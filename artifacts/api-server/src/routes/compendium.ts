import { Router, type IRouter } from "express";
import { and, eq, asc } from "drizzle-orm";
import {
  db,
  compendiumEntriesTable,
  type CompendiumEntryRow,
} from "@workspace/db";
import {
  ListCompendiumQueryParams,
  ListCompendiumResponse,
  GetCompendiumCountQueryParams,
  GetCompendiumCountResponse,
  CreateCompendiumEntryBody,
  GetCompendiumEntryResponse,
  GetCompendiumFacetsResponse,
  UpdateCompendiumEntryBody,
  UpdateCompendiumEntryResponse,
  ImportCompendiumBody,
  ImportCompendiumResponse,
  GenerateCompendiumEntryImageParams,
  GenerateCompendiumEntryImageBody,
  GenerateCompendiumEntryImageResponse,
} from "@workspace/api-zod";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server";
import { currentUserId, provisionUser } from "../lib/auth";
import {
  COMPENDIUM_CATEGORIES,
  isCompendiumCategory,
  getOfficialEntries,
  getOfficialEntry,
  getOfficialFacets,
  filterEntries,
  type CompendiumCategory,
  type CompendiumEntry,
  type CompendiumFilters,
} from "../lib/dnd/srd";
import { normalizeCompendiumData } from "../lib/import/normalize";
import { AiError } from "../lib/ai";
import { buildItemArtPrompt } from "../lib/ai/gm";
import { ObjectStorageService } from "../lib/objectStorage";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

function aiErrorResponse(err: unknown): { status: number; message: string } {
  if (err instanceof AiError) {
    return { status: 502, message: err.message };
  }
  return {
    status: 502,
    message: "The AI service is unavailable right now. Please try again.",
  };
}

async function uploadImageBuffer(buffer: Buffer): Promise<string> {
  const uploadURL = await objectStorageService.getObjectEntityUploadURL();
  const putResponse = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": "image/png" },
    body: new Uint8Array(buffer),
  });
  if (!putResponse.ok) {
    throw new Error(`Upload failed with status ${putResponse.status}`);
  }
  return objectStorageService.normalizeObjectEntityPath(uploadURL);
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toApiEntry(row: CompendiumEntryRow, viewerId: string): CompendiumEntry {
  const data = normalizeCompendiumData(
    row.category as CompendiumCategory,
    row.name,
    row.data ?? {},
  );
  const num = (v: unknown): number | undefined =>
    typeof v === "number" ? v : undefined;
  const str = (v: unknown): string | undefined =>
    typeof v === "string" ? v : undefined;
  return {
    id: row.id,
    category: row.category as CompendiumCategory,
    name: row.name,
    source: "homebrew",
    isOwner: row.userId === viewerId,
    ownerUserId: row.userId,
    createdAt: row.createdAt.toISOString(),
    level: num(data.level),
    school: str(data.school),
    classes: Array.isArray(data.classes)
      ? (data.classes as unknown[]).filter(
          (c): c is string => typeof c === "string",
        )
      : undefined,
    challengeRating: num(data.challengeRating),
    monsterType: str(data.monsterType),
    rarity: str(data.rarity),
    summary: str(data.summary),
    data,
  };
}

/**
 * Homebrew is a single global pool shared by all users. We de-duplicate by
 * slug so the same imported entry contributed by multiple users appears once
 * (the earliest-created wins). Ownership is preserved via isOwner/ownerUserId
 * so only the author can edit or delete.
 */
async function loadHomebrew(
  category: CompendiumCategory,
  viewerId: string,
): Promise<CompendiumEntry[]> {
  const rows = await db
    .select()
    .from(compendiumEntriesTable)
    .where(eq(compendiumEntriesTable.category, category))
    .orderBy(asc(compendiumEntriesTable.createdAt));
  const seen = new Set<string>();
  const deduped: CompendiumEntry[] = [];
  for (const row of rows) {
    const key = row.slug || slugify(row.name);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(toApiEntry(row, viewerId));
  }
  return deduped.sort((a, b) => a.name.localeCompare(b.name));
}

router.post("/compendium/import", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);
  const parsed = ImportCompendiumBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { sessionId, entries } = parsed.data;
  const errors: string[] = [];
  const values = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!isCompendiumCategory(e.category)) {
      errors.push(
        `Entry ${i + 1} ("${e.name}"): unknown category "${e.category}"`,
      );
      continue;
    }
    const data: Record<string, unknown> = { ...(e.data ?? {}) };
    if (e.summary != null) data.summary = e.summary;
    if (e.level != null) data.level = e.level;
    if (e.school != null) data.school = e.school;
    if (e.classes != null) data.classes = e.classes;
    if (e.challengeRating != null) data.challengeRating = e.challengeRating;
    if (e.monsterType != null) data.monsterType = e.monsterType;
    if (e.rarity != null) data.rarity = e.rarity;
    values.push({
      userId,
      sessionId: sessionId ?? null,
      category: e.category,
      name: e.name,
      slug: slugify(e.name),
      data: normalizeCompendiumData(e.category, e.name, data),
    });
  }
  if (values.length) {
    await db.insert(compendiumEntriesTable).values(values);
  }
  res.json(
    ImportCompendiumResponse.parse({ imported: values.length, errors }),
  );
});

router.get("/compendium/:category", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const category = req.params.category;
  if (!isCompendiumCategory(category)) {
    res.status(400).json({ error: `Unknown category "${category}"` });
    return;
  }
  const query = ListCompendiumQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const q = query.data;
  const filters: CompendiumFilters = {
    search: q.search,
    level: q.level,
    school: q.school,
    className: q.className,
    challengeRating: q.challengeRating,
    monsterType: q.monsterType,
    rarity: q.rarity,
  };

  const s = q.source;
  let pool: CompendiumEntry[] = [];
  if (s === undefined || s === "official" || s === "srd" || s === "original") {
    let official = getOfficialEntries(category);
    if (s === "srd") official = official.filter((e) => e.source === "srd");
    else if (s === "original")
      official = official.filter((e) => e.source === "original");
    pool = pool.concat(official);
  }
  if (s === undefined || s === "homebrew") {
    pool = pool.concat(await loadHomebrew(category, userId));
  }
  const result = filterEntries(pool, filters).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const offset = q.offset ?? 0;
  const paged =
    q.limit !== undefined ? result.slice(offset, offset + q.limit) : result;
  res.json(ListCompendiumResponse.parse(paged));
});

router.get("/compendium/:category/count", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const category = req.params.category;
  if (!isCompendiumCategory(category)) {
    res.status(400).json({ error: `Unknown category "${category}"` });
    return;
  }
  const query = GetCompendiumCountQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }
  const q = query.data;
  const filters: CompendiumFilters = {
    search: q.search,
    level: q.level,
    school: q.school,
    className: q.className,
    challengeRating: q.challengeRating,
    monsterType: q.monsterType,
    rarity: q.rarity,
  };

  const s = q.source;
  let pool: CompendiumEntry[] = [];
  if (s === undefined || s === "official" || s === "srd" || s === "original") {
    let official = getOfficialEntries(category);
    if (s === "srd") official = official.filter((e) => e.source === "srd");
    else if (s === "original")
      official = official.filter((e) => e.source === "original");
    pool = pool.concat(official);
  }
  if (s === undefined || s === "homebrew") {
    pool = pool.concat(await loadHomebrew(category, userId));
  }
  const total = filterEntries(pool, filters).length;
  res.json(GetCompendiumCountResponse.parse({ total }));
});

router.post("/compendium/:category", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);
  const category = req.params.category;
  if (!isCompendiumCategory(category)) {
    res.status(400).json({ error: `Unknown category "${category}"` });
    return;
  }
  const parsed = CreateCompendiumEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const d = parsed.data;
  const data: Record<string, unknown> = { ...(d.data ?? {}) };
  if (d.summary != null) data.summary = d.summary;
  if (d.level != null) data.level = d.level;
  if (d.school != null) data.school = d.school;
  if (d.classes != null) data.classes = d.classes;
  if (d.challengeRating != null) data.challengeRating = d.challengeRating;
  if (d.monsterType != null) data.monsterType = d.monsterType;
  if (d.rarity != null) data.rarity = d.rarity;

  const [row] = await db
    .insert(compendiumEntriesTable)
    .values({
      userId,
      sessionId: d.sessionId ?? null,
      category,
      name: d.name,
      slug: slugify(d.name),
      data: normalizeCompendiumData(category, d.name, data),
    })
    .returning();
  res.status(201).json(GetCompendiumEntryResponse.parse(toApiEntry(row, userId)));
});

router.get("/compendium/:category/facets", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const category = req.params.category;
  if (!isCompendiumCategory(category)) {
    res.status(400).json({ error: `Unknown category "${category}"` });
    return;
  }
  const srd = getOfficialFacets(category);
  const homebrew = await loadHomebrew(category, userId);
  const schools = new Set(srd.schools);
  const classes = new Set(srd.classes);
  const monsterTypes = new Set(srd.monsterTypes);
  const rarities = new Set(srd.rarities);
  const levels = new Set(srd.levels);
  const challengeRatings = new Set(srd.challengeRatings);
  for (const e of homebrew) {
    if (e.school) schools.add(e.school);
    for (const c of e.classes ?? []) classes.add(c);
    if (e.monsterType) monsterTypes.add(e.monsterType);
    if (e.rarity) rarities.add(e.rarity);
    if (e.level !== undefined) levels.add(e.level);
    if (e.challengeRating !== undefined)
      challengeRatings.add(e.challengeRating);
  }
  res.json(
    GetCompendiumFacetsResponse.parse({
      schools: [...schools].sort(),
      classes: [...classes].sort(),
      monsterTypes: [...monsterTypes].sort(),
      rarities: [...rarities].sort(),
      levels: [...levels].sort((a, b) => a - b),
      challengeRatings: [...challengeRatings].sort((a, b) => a - b),
    }),
  );
});

router.get(
  "/compendium/:category/:entryId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const category = req.params.category;
    if (!isCompendiumCategory(category)) {
      res.status(400).json({ error: `Unknown category "${category}"` });
      return;
    }
    const entryId = req.params.entryId;
    const official = getOfficialEntry(category, entryId);
    if (official) {
      res.json(GetCompendiumEntryResponse.parse(official));
      return;
    }
    const [row] = await db
      .select()
      .from(compendiumEntriesTable)
      .where(eq(compendiumEntriesTable.id, entryId));
    if (!row || row.category !== category) {
      res.status(404).json({ error: "Compendium entry not found" });
      return;
    }
    res.json(GetCompendiumEntryResponse.parse(toApiEntry(row, userId)));
  },
);

router.patch(
  "/compendium/:category/:entryId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const category = req.params.category;
    if (!isCompendiumCategory(category)) {
      res.status(400).json({ error: `Unknown category "${category}"` });
      return;
    }
    const parsed = UpdateCompendiumEntryBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const entryId = req.params.entryId;
    const [row] = await db
      .select()
      .from(compendiumEntriesTable)
      .where(eq(compendiumEntriesTable.id, entryId));
    if (!row || row.userId !== userId || row.category !== category) {
      res.status(404).json({ error: "Compendium entry not found" });
      return;
    }
    const d = parsed.data;
    const data: Record<string, unknown> = {
      ...(row.data ?? {}),
      ...(d.data ?? {}),
    };
    if (d.summary !== undefined) data.summary = d.summary ?? undefined;
    if (d.level !== undefined) data.level = d.level ?? undefined;
    if (d.school !== undefined) data.school = d.school ?? undefined;
    if (d.classes !== undefined) data.classes = d.classes;
    if (d.challengeRating !== undefined)
      data.challengeRating = d.challengeRating ?? undefined;
    if (d.monsterType !== undefined)
      data.monsterType = d.monsterType ?? undefined;
    if (d.rarity !== undefined) data.rarity = d.rarity ?? undefined;

    const nextName = d.name ?? row.name;
    const [updated] = await db
      .update(compendiumEntriesTable)
      .set({
        name: nextName,
        slug: d.name ? slugify(d.name) : row.slug,
        data: normalizeCompendiumData(
          category as CompendiumCategory,
          nextName,
          data,
        ),
      })
      .where(eq(compendiumEntriesTable.id, row.id))
      .returning();
    res.json(UpdateCompendiumEntryResponse.parse(toApiEntry(updated, userId)));
  },
);

router.post(
  "/compendium/:category/:entryId/image",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    await provisionUser(userId);
    const params = GenerateCompendiumEntryImageParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsedBody = GenerateCompendiumEntryImageBody.safeParse(
      req.body ?? {},
    );
    if (!parsedBody.success) {
      res.status(400).json({ error: parsedBody.error.message });
      return;
    }
    const { category, entryId } = params.data;
    if (!isCompendiumCategory(category)) {
      res.status(400).json({ error: `Unknown category "${category}"` });
      return;
    }

    // Resolve the source entry: either a read-only SRD entry (which we copy
    // into homebrew to carry the art) or an existing homebrew entry the
    // requesting user owns.
    const srd = getOfficialEntry(category, entryId);
    let homebrew: CompendiumEntryRow | undefined;
    if (!srd) {
      const [row] = await db
        .select()
        .from(compendiumEntriesTable)
        .where(eq(compendiumEntriesTable.id, entryId));
      if (!row || row.userId !== userId || row.category !== category) {
        res.status(404).json({ error: "Compendium entry not found" });
        return;
      }
      homebrew = row;
    }

    const name = srd ? srd.name : homebrew!.name;
    const summary = srd ? srd.summary : homebrew!.data?.summary;
    const description =
      parsedBody.data.description?.trim() ||
      [name, typeof summary === "string" ? summary : null]
        .filter(Boolean)
        .join(". ");

    let buffer: Buffer;
    try {
      buffer = await generateImageBuffer(
        buildItemArtPrompt(description),
        "1024x1024",
      );
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
      return;
    }

    let objectPath: string;
    try {
      objectPath = await uploadImageBuffer(buffer);
    } catch (err) {
      req.log.error({ err }, "Failed to store compendium entry image");
      res.status(502).json({
        error: "The image was generated but could not be saved.",
      });
      return;
    }

    if (srd) {
      // SRD entries are immutable, so persist a homebrew copy that carries the
      // generated art plus the entry's facet fields.
      const data: Record<string, unknown> = { ...(srd.data ?? {}) };
      if (srd.summary != null) data.summary = srd.summary;
      if (srd.level != null) data.level = srd.level;
      if (srd.school != null) data.school = srd.school;
      if (srd.classes != null) data.classes = srd.classes;
      if (srd.challengeRating != null)
        data.challengeRating = srd.challengeRating;
      if (srd.monsterType != null) data.monsterType = srd.monsterType;
      if (srd.rarity != null) data.rarity = srd.rarity;
      data.imageUrl = objectPath;
      const [row] = await db
        .insert(compendiumEntriesTable)
        .values({
          userId,
          sessionId: null,
          category,
          name: srd.name,
          slug: slugify(srd.name),
          data: normalizeCompendiumData(category, srd.name, data),
        })
        .returning();
      res
        .status(201)
        .json(GenerateCompendiumEntryImageResponse.parse(toApiEntry(row, userId)));
      return;
    }

    const data: Record<string, unknown> = {
      ...(homebrew!.data ?? {}),
      imageUrl: objectPath,
    };
    const [updated] = await db
      .update(compendiumEntriesTable)
      .set({ data: normalizeCompendiumData(category, homebrew!.name, data) })
      .where(eq(compendiumEntriesTable.id, homebrew!.id))
      .returning();
    res.json(
      GenerateCompendiumEntryImageResponse.parse(toApiEntry(updated, userId)),
    );
  },
);

router.delete(
  "/compendium/:category/:entryId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const category = req.params.category;
    if (!isCompendiumCategory(category)) {
      res.status(400).json({ error: `Unknown category "${category}"` });
      return;
    }
    const entryId = req.params.entryId;
    const [row] = await db
      .select()
      .from(compendiumEntriesTable)
      .where(eq(compendiumEntriesTable.id, entryId));
    if (!row || row.userId !== userId || row.category !== category) {
      res.status(404).json({ error: "Compendium entry not found" });
      return;
    }
    await db
      .delete(compendiumEntriesTable)
      .where(eq(compendiumEntriesTable.id, row.id));
    res.sendStatus(204);
  },
);

export { COMPENDIUM_CATEGORIES };
export default router;
