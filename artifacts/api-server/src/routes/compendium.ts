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
  CreateCompendiumEntryBody,
  GetCompendiumEntryResponse,
  GetCompendiumFacetsResponse,
  UpdateCompendiumEntryBody,
  UpdateCompendiumEntryResponse,
  ImportCompendiumBody,
  ImportCompendiumResponse,
} from "@workspace/api-zod";
import { currentUserId, provisionUser } from "../lib/auth";
import {
  COMPENDIUM_CATEGORIES,
  isCompendiumCategory,
  getSrdEntries,
  getSrdEntry,
  getSrdFacets,
  filterEntries,
  type CompendiumCategory,
  type CompendiumEntry,
  type CompendiumFilters,
} from "../lib/dnd/srd";
import { normalizeCompendiumData } from "../lib/import/normalize";

const router: IRouter = Router();

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toApiEntry(row: CompendiumEntryRow): CompendiumEntry {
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

async function loadHomebrew(
  userId: string,
  category: CompendiumCategory,
): Promise<CompendiumEntry[]> {
  const rows = await db
    .select()
    .from(compendiumEntriesTable)
    .where(
      and(
        eq(compendiumEntriesTable.userId, userId),
        eq(compendiumEntriesTable.category, category),
      ),
    )
    .orderBy(asc(compendiumEntriesTable.name));
  return rows.map(toApiEntry);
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

  let pool: CompendiumEntry[] = [];
  if (q.source !== "homebrew") {
    pool = pool.concat(getSrdEntries(category));
  }
  if (q.source !== "srd") {
    pool = pool.concat(await loadHomebrew(userId, category));
  }
  const result = filterEntries(pool, filters).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  res.json(ListCompendiumResponse.parse(result));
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
  res.status(201).json(GetCompendiumEntryResponse.parse(toApiEntry(row)));
});

router.get("/compendium/:category/facets", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const category = req.params.category;
  if (!isCompendiumCategory(category)) {
    res.status(400).json({ error: `Unknown category "${category}"` });
    return;
  }
  const srd = getSrdFacets(category);
  const homebrew = await loadHomebrew(userId, category);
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
    const srd = getSrdEntry(category, entryId);
    if (srd) {
      res.json(GetCompendiumEntryResponse.parse(srd));
      return;
    }
    const [row] = await db
      .select()
      .from(compendiumEntriesTable)
      .where(eq(compendiumEntriesTable.id, entryId));
    if (!row || row.userId !== userId || row.category !== category) {
      res.status(404).json({ error: "Compendium entry not found" });
      return;
    }
    res.json(GetCompendiumEntryResponse.parse(toApiEntry(row)));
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
    res.json(UpdateCompendiumEntryResponse.parse(toApiEntry(updated)));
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
