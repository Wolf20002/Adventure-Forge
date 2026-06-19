import { eq } from "drizzle-orm";
import {
  db,
  importJobsTable,
  importCandidatesTable,
  compendiumEntriesTable,
  npcsTable,
  adventureHooksTable,
  type ImportFile,
  type InsertImportCandidate,
} from "@workspace/db";
import { getOfficialEntries, type CompendiumCategory } from "../dnd/srd";
import { ObjectStorageService } from "../objectStorage";
import { extractText } from "./extract";
import {
  chunkText,
  extractCandidatesFromChunk,
  type ExtractedCandidate,
} from "./ai";

/** Safety cap so a huge book cannot run unbounded AI calls. */
const MAX_CHUNKS = 80;

const storage = new ObjectStorageService();

function norm(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Pre-loads the set of existing entry names (per type) the new candidates will
 * be checked against for duplicate flagging. Compendium types include both SRD
 * and the user's existing homebrew; npc/hook check the user's own records.
 */
async function buildDuplicateIndex(
  userId: string,
): Promise<Map<string, Set<string>>> {
  const index = new Map<string, Set<string>>();

  const homebrew = await db
    .select({
      category: compendiumEntriesTable.category,
      name: compendiumEntriesTable.name,
    })
    .from(compendiumEntriesTable)
    .where(eq(compendiumEntriesTable.userId, userId));
  for (const row of homebrew) {
    const set = index.get(row.category) ?? new Set<string>();
    set.add(norm(row.name));
    index.set(row.category, set);
  }

  for (const category of [
    "spells",
    "monsters",
    "magic-items",
    "equipment",
    "feats",
    "conditions",
    "damage-types",
    "races",
    "subraces",
    "classes",
    "subclasses",
    "backgrounds",
  ] as CompendiumCategory[]) {
    const set = index.get(category) ?? new Set<string>();
    for (const e of getOfficialEntries(category)) set.add(norm(e.name));
    index.set(category, set);
  }

  const npcs = await db
    .select({ name: npcsTable.name })
    .from(npcsTable)
    .where(eq(npcsTable.ownerUserId, userId));
  const npcSet = new Set<string>(npcs.map((n) => norm(n.name)));
  index.set("npc", npcSet);

  const hooks = await db
    .select({ title: adventureHooksTable.title })
    .from(adventureHooksTable)
    .where(eq(adventureHooksTable.ownerUserId, userId));
  index.set("hook", new Set<string>(hooks.map((h) => norm(h.title))));

  return index;
}

async function downloadBuffer(objectPath: string): Promise<Buffer> {
  const file = await storage.getObjectEntityFile(objectPath);
  const response = await storage.downloadObject(file);
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

type Progress = {
  processedFiles: number;
  processedUnits: number;
  totalUnits: number;
  counts: Record<string, number>;
  candidateCount: number;
  currentFile: string | null;
  message: string;
};

/**
 * Runs an import job end to end in the background: downloads each file, extracts
 * text, runs AI extraction per chunk, and stages candidates for review. Updates
 * the job row continuously so the frontend can poll progress. Never throws — any
 * failure is recorded on the job row as status "failed".
 */
export async function runImportJob(jobId: string): Promise<void> {
  const [job] = await db
    .select()
    .from(importJobsTable)
    .where(eq(importJobsTable.id, jobId));
  if (!job) return;

  const files: ImportFile[] = job.files ?? [];
  const userId = job.ownerUserId;

  const progress: Progress = {
    processedFiles: 0,
    processedUnits: 0,
    totalUnits: 0,
    counts: {},
    candidateCount: 0,
    currentFile: null,
    message: "Starting import",
  };

  await db
    .update(importJobsTable)
    .set({ status: "processing", message: progress.message })
    .where(eq(importJobsTable.id, jobId));

  try {
    const duplicateIndex = await buildDuplicateIndex(userId);
    const seen = new Map<string, Set<string>>();

    for (const file of files) {
      progress.currentFile = file.name;
      progress.message = `Reading ${file.name}`;
      await persist(jobId, progress);

      let text = "";
      try {
        const buffer = await downloadBuffer(file.objectPath);
        const extracted = await extractText(
          buffer,
          file.contentType,
          file.name,
        );
        text = extracted.text;
      } catch (err) {
        progress.message = `Could not read ${file.name}: ${
          err instanceof Error ? err.message : "unknown error"
        }`;
        progress.processedFiles += 1;
        await persist(jobId, progress);
        continue;
      }

      const chunks = chunkText(text).slice(0, MAX_CHUNKS);
      progress.totalUnits += chunks.length;
      progress.message = `Analyzing ${file.name} (${chunks.length} sections)`;
      await persist(jobId, progress);

      for (const chunk of chunks) {
        let candidates: ExtractedCandidate[] = [];
        try {
          candidates = await extractCandidatesFromChunk(chunk);
        } catch {
          candidates = [];
        }
        if (candidates.length) {
          const rows: InsertImportCandidate[] = [];
          for (const c of candidates) {
            const existing = duplicateIndex.get(c.type);
            const seenSet = seen.get(c.type) ?? new Set<string>();
            const key = norm(c.name);
            const isDuplicate =
              (existing?.has(key) ?? false) || seenSet.has(key);
            seenSet.add(key);
            seen.set(c.type, seenSet);
            rows.push({
              jobId,
              ownerUserId: userId,
              type: c.type,
              name: c.name,
              summary: c.summary,
              data: c.data,
              isDuplicate,
              sourceFile: file.name,
            });
            progress.counts[c.type] = (progress.counts[c.type] ?? 0) + 1;
          }
          await db.insert(importCandidatesTable).values(rows);
          progress.candidateCount += rows.length;
        }
        progress.processedUnits += 1;
        await persist(jobId, progress);
      }

      progress.processedFiles += 1;
      await persist(jobId, progress);
    }

    progress.currentFile = null;
    progress.message =
      progress.candidateCount > 0
        ? `Found ${progress.candidateCount} entries to review`
        : "No D&D content was found in the uploaded files";
    await db
      .update(importJobsTable)
      .set({
        status: "completed",
        processedFiles: progress.processedFiles,
        processedUnits: progress.processedUnits,
        totalUnits: progress.totalUnits,
        counts: progress.counts,
        candidateCount: progress.candidateCount,
        currentFile: null,
        message: progress.message,
      })
      .where(eq(importJobsTable.id, jobId));
  } catch (err) {
    await db
      .update(importJobsTable)
      .set({
        status: "failed",
        error: err instanceof Error ? err.message : "Import failed",
        message: "Import failed",
      })
      .where(eq(importJobsTable.id, jobId));
  }
}

async function persist(jobId: string, p: Progress): Promise<void> {
  await db
    .update(importJobsTable)
    .set({
      processedFiles: p.processedFiles,
      processedUnits: p.processedUnits,
      totalUnits: p.totalUnits,
      counts: p.counts,
      candidateCount: p.candidateCount,
      currentFile: p.currentFile,
      message: p.message,
    })
    .where(eq(importJobsTable.id, jobId));
}
