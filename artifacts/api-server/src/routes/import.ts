import { Router, type IRouter } from "express";
import { and, eq, desc, inArray } from "drizzle-orm";
import {
  db,
  importJobsTable,
  importCandidatesTable,
  compendiumEntriesTable,
  npcsTable,
  adventureHooksTable,
  type ImportJobRow,
  type ImportCandidateRow,
  type ImportFile,
  type NpcAbilityScores,
} from "@workspace/db";
import {
  CreateImportJobBody,
  GetImportJobResponse,
  ListImportJobsResponse,
  ListImportCandidatesResponse,
  ListImportCandidatesQueryParams,
  UpdateImportCandidateBody,
  UpdateImportCandidateResponse,
  BulkUpdateImportCandidatesBody,
  BulkUpdateImportCandidatesResponse,
  CommitImportJobResponse,
} from "@workspace/api-zod";
import { currentUserId, provisionUser } from "../lib/auth";
import { isCompendiumCategory } from "../lib/dnd/srd";
import { isImportType } from "../lib/import/ai";
import { normalizeCompendiumData } from "../lib/import/normalize";
import { runImportJob } from "../lib/import/processor";

const router: IRouter = Router();

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toApiJob(row: ImportJobRow): Record<string, unknown> {
  return {
    id: row.id,
    status: row.status,
    files: row.files ?? [],
    totalFiles: row.totalFiles,
    processedFiles: row.processedFiles,
    currentFile: row.currentFile,
    totalUnits: row.totalUnits,
    processedUnits: row.processedUnits,
    message: row.message,
    counts: row.counts ?? {},
    candidateCount: row.candidateCount,
    error: row.error,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toApiCandidate(row: ImportCandidateRow): Record<string, unknown> {
  return {
    id: row.id,
    jobId: row.jobId,
    type: row.type,
    name: row.name,
    summary: row.summary,
    data: row.data ?? {},
    isDuplicate: row.isDuplicate,
    duplicateOf: row.duplicateOf,
    status: row.status,
    committedId: row.committedId,
    sourceFile: row.sourceFile,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadOwnedJob(
  jobId: string,
  userId: string,
): Promise<ImportJobRow | null> {
  const [row] = await db
    .select()
    .from(importJobsTable)
    .where(eq(importJobsTable.id, jobId));
  if (!row || row.ownerUserId !== userId) return null;
  return row;
}

router.get("/import/jobs", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);
  const rows = await db
    .select()
    .from(importJobsTable)
    .where(eq(importJobsTable.ownerUserId, userId))
    .orderBy(desc(importJobsTable.createdAt));
  res.json(ListImportJobsResponse.parse(rows.map(toApiJob)));
});

router.post("/import/jobs", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);
  const parsed = CreateImportJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const files: ImportFile[] = parsed.data.files.map((f) => ({
    objectPath: f.objectPath,
    name: f.name,
    contentType: f.contentType,
  }));
  const [row] = await db
    .insert(importJobsTable)
    .values({
      ownerUserId: userId,
      status: "pending",
      files,
      totalFiles: files.length,
      message: "Queued for processing",
    })
    .returning();
  // Fire-and-forget background processing; the frontend polls job status.
  void runImportJob(row.id).catch((err) => {
    req.log.error({ err, jobId: row.id }, "Import job processing failed");
  });
  res.status(201).json(GetImportJobResponse.parse(toApiJob(row)));
});

router.get("/import/jobs/:jobId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const job = await loadOwnedJob(req.params.jobId, userId);
  if (!job) {
    res.status(404).json({ error: "Import job not found" });
    return;
  }
  res.json(GetImportJobResponse.parse(toApiJob(job)));
});

router.delete("/import/jobs/:jobId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const job = await loadOwnedJob(req.params.jobId, userId);
  if (!job) {
    res.status(404).json({ error: "Import job not found" });
    return;
  }
  await db.delete(importJobsTable).where(eq(importJobsTable.id, job.id));
  res.sendStatus(204);
});

router.get(
  "/import/jobs/:jobId/candidates",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const job = await loadOwnedJob(req.params.jobId, userId);
    if (!job) {
      res.status(404).json({ error: "Import job not found" });
      return;
    }
    const query = ListImportCandidatesQueryParams.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: query.error.message });
      return;
    }
    const conditions = [eq(importCandidatesTable.jobId, job.id)];
    if (query.data.status) {
      conditions.push(eq(importCandidatesTable.status, query.data.status));
    }
    if (query.data.type) {
      conditions.push(eq(importCandidatesTable.type, query.data.type));
    }
    const rows = await db
      .select()
      .from(importCandidatesTable)
      .where(and(...conditions))
      .orderBy(importCandidatesTable.type, importCandidatesTable.name);
    res.json(ListImportCandidatesResponse.parse(rows.map(toApiCandidate)));
  },
);

router.post(
  "/import/jobs/:jobId/candidates/bulk",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const job = await loadOwnedJob(req.params.jobId, userId);
    if (!job) {
      res.status(404).json({ error: "Import job not found" });
      return;
    }
    const parsed = BulkUpdateImportCandidatesBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { status, ids, type } = parsed.data;
    const conditions = [eq(importCandidatesTable.jobId, job.id)];
    if (type) conditions.push(eq(importCandidatesTable.type, type));
    if (ids && ids.length > 0) {
      conditions.push(inArray(importCandidatesTable.id, ids));
    }
    // Never re-touch already-committed candidates.
    conditions.push(inArray(importCandidatesTable.status, ["pending", "approved", "rejected"]));
    const updated = await db
      .update(importCandidatesTable)
      .set({ status })
      .where(and(...conditions))
      .returning({ id: importCandidatesTable.id });
    res.json(
      BulkUpdateImportCandidatesResponse.parse({ updated: updated.length }),
    );
  },
);

router.patch(
  "/import/candidates/:candidateId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const parsed = UpdateImportCandidateBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [row] = await db
      .select()
      .from(importCandidatesTable)
      .where(eq(importCandidatesTable.id, req.params.candidateId));
    if (!row || row.ownerUserId !== userId) {
      res.status(404).json({ error: "Candidate not found" });
      return;
    }
    if (row.status === "committed") {
      res.status(400).json({ error: "Candidate already committed" });
      return;
    }
    const d = parsed.data;
    const [updated] = await db
      .update(importCandidatesTable)
      .set({
        name: d.name ?? row.name,
        summary: d.summary ?? row.summary,
        data: d.data ?? row.data,
        status: d.status ?? row.status,
      })
      .where(eq(importCandidatesTable.id, row.id))
      .returning();
    res.json(UpdateImportCandidateResponse.parse(toApiCandidate(updated)));
  },
);

const DEFAULT_ABILITY_SCORES: NpcAbilityScores = {
  strength: 10,
  dexterity: 10,
  constitution: 10,
  intelligence: 10,
  wisdom: 10,
  charisma: 10,
};

function coerceAbilityScores(value: unknown): NpcAbilityScores {
  if (!value || typeof value !== "object") return { ...DEFAULT_ABILITY_SCORES };
  const v = value as Record<string, unknown>;
  const pick = (...keys: string[]): number => {
    for (const k of keys) {
      if (typeof v[k] === "number") return v[k] as number;
    }
    return 10;
  };
  return {
    strength: pick("strength", "str"),
    dexterity: pick("dexterity", "dex"),
    constitution: pick("constitution", "con"),
    intelligence: pick("intelligence", "int"),
    wisdom: pick("wisdom", "wis"),
    charisma: pick("charisma", "cha"),
  };
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((x): x is string => typeof x === "string")
    : [];
}

router.post("/import/jobs/:jobId/commit", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);
  const job = await loadOwnedJob(req.params.jobId, userId);
  if (!job) {
    res.status(404).json({ error: "Import job not found" });
    return;
  }
  const approved = await db
    .select()
    .from(importCandidatesTable)
    .where(
      and(
        eq(importCandidatesTable.jobId, job.id),
        eq(importCandidatesTable.status, "approved"),
      ),
    );

  const errors: string[] = [];
  const counts: Record<string, number> = {};
  let committed = 0;

  // Each candidate is inserted into its target table, then atomically claimed by
  // flipping its status from "approved" to "committed". If two commit requests
  // race, only one wins the conditional update; the loser deletes its orphaned
  // insert so no duplicate compendium/NPC/hook rows are ever created.
  const deleteOrphan = async (
    type: string,
    committedId: string,
  ): Promise<void> => {
    if (type === "npc") {
      await db.delete(npcsTable).where(eq(npcsTable.id, committedId));
    } else if (type === "hook") {
      await db
        .delete(adventureHooksTable)
        .where(eq(adventureHooksTable.id, committedId));
    } else {
      await db
        .delete(compendiumEntriesTable)
        .where(eq(compendiumEntriesTable.id, committedId));
    }
  };

  for (const c of approved) {
    try {
      let committedId: string;
      if (isCompendiumCategory(c.type)) {
        const data: Record<string, unknown> = { ...(c.data ?? {}) };
        if (c.summary) data.summary = c.summary;
        const normalized = normalizeCompendiumData(c.type, c.name, data);
        const [entry] = await db
          .insert(compendiumEntriesTable)
          .values({
            userId,
            sessionId: null,
            category: c.type,
            name: c.name,
            slug: slugify(c.name),
            data: normalized,
          })
          .returning({ id: compendiumEntriesTable.id });
        committedId = entry.id;
      } else if (c.type === "npc") {
        const data = c.data ?? {};
        const [npc] = await db
          .insert(npcsTable)
          .values({
            ownerUserId: userId,
            sessionId: null,
            name: c.name,
            race: asString(data.race, "Unknown"),
            role: asString(data.role, "NPC"),
            challengeRating: asString(data.challengeRating, "0"),
            abilityScores: coerceAbilityScores(data.abilityScores),
            inventory: asStringArray(data.inventory),
            personality: asString(data.personality, c.summary),
            background: asString(data.background),
            source: "homebrew",
          })
          .returning({ id: npcsTable.id });
        committedId = npc.id;
      } else if (c.type === "hook") {
        const data = c.data ?? {};
        const [hook] = await db
          .insert(adventureHooksTable)
          .values({
            ownerUserId: userId,
            sessionId: null,
            title: c.name,
            premise: asString(data.premise, c.summary),
            keyNpcs: asStringArray(data.keyNpcs),
            consequence: asString(data.consequence),
          })
          .returning({ id: adventureHooksTable.id });
        committedId = hook.id;
      } else {
        errors.push(`${c.name}: unknown type "${c.type}"`);
        continue;
      }

      const claimed = await db
        .update(importCandidatesTable)
        .set({ status: "committed", committedId })
        .where(
          and(
            eq(importCandidatesTable.id, c.id),
            eq(importCandidatesTable.status, "approved"),
          ),
        )
        .returning({ id: importCandidatesTable.id });

      if (claimed.length === 0) {
        // Lost the race: another commit already handled this candidate.
        await deleteOrphan(c.type, committedId);
        continue;
      }
      counts[c.type] = (counts[c.type] ?? 0) + 1;
      committed += 1;
    } catch (err) {
      errors.push(
        `${c.name}: ${err instanceof Error ? err.message : "commit failed"}`,
      );
    }
  }

  res.json(CommitImportJobResponse.parse({ committed, errors, counts }));
});

export default router;
