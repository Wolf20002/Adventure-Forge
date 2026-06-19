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
import {
  getOfficialEntries,
  isCompendiumCategory,
  type CompendiumCategory,
} from "../dnd/srd";
import {
  compendiumFingerprint,
  npcCandidateFingerprint,
  npcRowFingerprint,
  hookCandidateFingerprint,
  hookRowFingerprint,
} from "./normalize";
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
 * One existing-library name bucket: the original display name (for labelling a
 * skipped duplicate) plus the set of content fingerprints stored under that
 * (normalized) name. A name can have multiple fingerprints when several entries
 * share a name but differ in content.
 */
type NameBucket = { displayName: string; fingerprints: Set<string> };
type DuplicateIndex = Map<string, Map<string, NameBucket>>;

function addToIndex(
  index: DuplicateIndex,
  type: string,
  name: string,
  fingerprint: string,
): void {
  const byName = index.get(type) ?? new Map<string, NameBucket>();
  const key = norm(name);
  const bucket = byName.get(key) ?? {
    displayName: name,
    fingerprints: new Set<string>(),
  };
  bucket.fingerprints.add(fingerprint);
  byName.set(key, bucket);
  index.set(type, byName);
}

/**
 * Pre-loads the existing entries (per type) new candidates are checked against,
 * keeping both the normalized name (for "possible duplicate" flagging) and a
 * content fingerprint (for auto-rejecting exact duplicates). Compendium types
 * include both SRD/official and the user's existing homebrew; npc/hook check the
 * user's own records.
 */
async function buildDuplicateIndex(userId: string): Promise<DuplicateIndex> {
  const index: DuplicateIndex = new Map();

  const homebrew = await db
    .select({
      category: compendiumEntriesTable.category,
      name: compendiumEntriesTable.name,
      data: compendiumEntriesTable.data,
    })
    .from(compendiumEntriesTable)
    .where(eq(compendiumEntriesTable.userId, userId));
  for (const row of homebrew) {
    if (!isCompendiumCategory(row.category)) continue;
    // Homebrew rows already store the summary inside data (merged at commit).
    const fp = compendiumFingerprint(row.category, row.name, row.data ?? {});
    addToIndex(index, row.category, row.name, fp);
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
    for (const e of getOfficialEntries(category)) {
      const fp = compendiumFingerprint(category, e.name, e.data ?? {}, e.summary);
      addToIndex(index, category, e.name, fp);
    }
  }

  const npcs = await db
    .select({
      name: npcsTable.name,
      race: npcsTable.race,
      role: npcsTable.role,
      challengeRating: npcsTable.challengeRating,
      abilityScores: npcsTable.abilityScores,
      inventory: npcsTable.inventory,
      personality: npcsTable.personality,
      background: npcsTable.background,
    })
    .from(npcsTable)
    .where(eq(npcsTable.ownerUserId, userId));
  for (const n of npcs) addToIndex(index, "npc", n.name, npcRowFingerprint(n));

  const hooks = await db
    .select({
      title: adventureHooksTable.title,
      premise: adventureHooksTable.premise,
      keyNpcs: adventureHooksTable.keyNpcs,
      consequence: adventureHooksTable.consequence,
    })
    .from(adventureHooksTable)
    .where(eq(adventureHooksTable.ownerUserId, userId));
  for (const h of hooks) addToIndex(index, "hook", h.title, hookRowFingerprint(h));

  return index;
}

/** Content fingerprint for an extracted candidate in committed shape. */
function candidateFingerprint(c: ExtractedCandidate): string {
  if (isCompendiumCategory(c.type)) {
    return compendiumFingerprint(c.type, c.name, c.data, c.summary);
  }
  if (c.type === "npc") return npcCandidateFingerprint(c.data, c.summary);
  return hookCandidateFingerprint(c.data, c.summary);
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
  /** Exact duplicates auto-rejected during staging (not persisted as a column). */
  autoSkipped: number;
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
    autoSkipped: 0,
    currentFile: null,
    message: "Starting import",
  };

  await db
    .update(importJobsTable)
    .set({ status: "processing", message: progress.message })
    .where(eq(importJobsTable.id, jobId));

  try {
    const duplicateIndex = await buildDuplicateIndex(userId);
    // Candidates already staged earlier in this same job, so a book that lists
    // the same entry twice de-dupes against itself too.
    const seen: DuplicateIndex = new Map();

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
            const key = norm(c.name);
            const fp = candidateFingerprint(c);
            const libBucket = duplicateIndex.get(c.type)?.get(key);
            const seenBucket = seen.get(c.type)?.get(key);

            // A name match (against the library or earlier in this job) is a
            // "possible duplicate"; a name + content match is an exact duplicate
            // that we auto-reject so it never clutters the review list.
            const nameMatch = Boolean(libBucket) || Boolean(seenBucket);
            const exactBucket = libBucket?.fingerprints.has(fp)
              ? libBucket
              : seenBucket?.fingerprints.has(fp)
                ? seenBucket
                : null;

            // Record this candidate so later candidates de-dupe against it.
            addToIndex(seen, c.type, c.name, fp);

            rows.push({
              jobId,
              ownerUserId: userId,
              type: c.type,
              name: c.name,
              summary: c.summary,
              data: c.data,
              isDuplicate: nameMatch,
              duplicateOf: exactBucket ? exactBucket.displayName : null,
              status: exactBucket ? "rejected" : "pending",
              sourceFile: file.name,
            });
            if (exactBucket) progress.autoSkipped += 1;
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
    const reviewable = progress.candidateCount - progress.autoSkipped;
    const skippedNote =
      progress.autoSkipped > 0
        ? ` (${progress.autoSkipped} exact ${
            progress.autoSkipped === 1 ? "duplicate" : "duplicates"
          } auto-skipped)`
        : "";
    progress.message =
      progress.candidateCount === 0
        ? "No D&D content was found in the uploaded files"
        : reviewable > 0
          ? `Found ${reviewable} ${
              reviewable === 1 ? "entry" : "entries"
            } to review${skippedNote}`
          : `All ${progress.autoSkipped} ${
              progress.autoSkipped === 1 ? "entry was" : "entries were"
            } exact duplicates and auto-skipped`;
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
