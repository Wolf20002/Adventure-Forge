import { Router, type IRouter } from "express";
import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  favoritesTable,
  npcsTable,
  libraryEncountersTable,
  adventureHooksTable,
  settlementsTable,
  gameMapsTable,
  treasureHoardsTable,
  trapsTable,
  randomTablesTable,
  questsTable,
  puzzlesTable,
  compendiumEntriesTable,
  type FavoriteType,
  type FavoriteRow,
} from "@workspace/db";
import {
  AddFavoriteBody,
  RemoveFavoriteQueryParams,
  ListFavoritesResponse,
  ListFavoritesResponseItem,
} from "@workspace/api-zod";
import { currentUserId, provisionUser } from "../lib/auth";
import {
  getOfficialEntry,
  isCompendiumCategory,
  type CompendiumCategory,
} from "../lib/dnd/srd";

const router: IRouter = Router();

const LIBRARY_KIND: Record<Exclude<FavoriteType, "compendium">, string> = {
  npc: "NPC",
  encounter: "Encounter",
  hook: "Adventure Hook",
  settlement: "Settlement",
  map: "Map",
  treasure: "Treasure Hoard",
  trap: "Trap",
  table: "Random Table",
  quest: "Quest",
  puzzle: "Puzzle",
};

const COMPENDIUM_KIND: Record<string, string> = {
  spells: "Spell",
  monsters: "Monster",
  "magic-items": "Magic Item",
  equipment: "Equipment",
  feats: "Feat",
  conditions: "Condition",
  "damage-types": "Damage Type",
  races: "Race",
  subraces: "Subrace",
  classes: "Class",
  subclasses: "Subclass",
  backgrounds: "Background",
};

/** Storage key for the entityId column. Compendium favorites embed the category. */
function toEntityId(
  type: FavoriteType,
  refId: string,
  category: string | null | undefined,
): string {
  return type === "compendium" ? `${category}:${refId}` : refId;
}

type ResolvedFavorite = {
  id: string;
  type: FavoriteType;
  refId: string;
  category: string | null;
  name: string;
  kind: string;
};

/**
 * Resolve a batch of favorite rows into display data, looking up the referenced
 * entities and skipping any that no longer exist or are not owned by the user.
 * Output preserves the input order.
 */
async function resolveFavorites(
  userId: string,
  rows: FavoriteRow[],
): Promise<ResolvedFavorite[]> {
  // Bucket library refs by type and collect compendium refs.
  const libraryIdsByType = new Map<
    Exclude<FavoriteType, "compendium">,
    Set<string>
  >();
  const compendiumHomebrewIds = new Set<string>();

  for (const row of rows) {
    if (row.entityType === "compendium") {
      const [category, ...rest] = row.entityId.split(":");
      const entryId = rest.join(":");
      if (!category || !entryId) continue;
      // Official entries resolve in-memory; collect ids that might be homebrew.
      if (!getOfficialEntry(category as CompendiumCategory, entryId)) {
        compendiumHomebrewIds.add(entryId);
      }
    } else {
      const set =
        libraryIdsByType.get(row.entityType) ?? new Set<string>();
      set.add(row.entityId);
      libraryIdsByType.set(row.entityType, set);
    }
  }

  // Resolve each library type with a single query, filtered to the owner.
  const libraryNames = new Map<string, string>(); // `${type}:${id}` -> name
  async function loadLibrary(
    type: Exclude<FavoriteType, "compendium">,
    fetcher: (
      ids: string[],
    ) => Promise<{ id: string; name: string; owner: string | null }[]>,
  ) {
    const ids = [...(libraryIdsByType.get(type) ?? [])];
    if (!ids.length) return;
    const found = await fetcher(ids);
    for (const r of found) {
      if (r.owner === userId) libraryNames.set(`${type}:${r.id}`, r.name);
    }
  }

  await Promise.all([
    loadLibrary("npc", (ids) =>
      db
        .select({
          id: npcsTable.id,
          name: npcsTable.name,
          owner: npcsTable.ownerUserId,
        })
        .from(npcsTable)
        .where(inArray(npcsTable.id, ids)),
    ),
    loadLibrary("encounter", (ids) =>
      db
        .select({
          id: libraryEncountersTable.id,
          name: libraryEncountersTable.name,
          owner: libraryEncountersTable.ownerUserId,
        })
        .from(libraryEncountersTable)
        .where(inArray(libraryEncountersTable.id, ids)),
    ),
    loadLibrary("hook", (ids) =>
      db
        .select({
          id: adventureHooksTable.id,
          name: adventureHooksTable.title,
          owner: adventureHooksTable.ownerUserId,
        })
        .from(adventureHooksTable)
        .where(inArray(adventureHooksTable.id, ids)),
    ),
    loadLibrary("settlement", (ids) =>
      db
        .select({
          id: settlementsTable.id,
          name: settlementsTable.name,
          owner: settlementsTable.ownerUserId,
        })
        .from(settlementsTable)
        .where(inArray(settlementsTable.id, ids)),
    ),
    loadLibrary("map", (ids) =>
      db
        .select({
          id: gameMapsTable.id,
          name: gameMapsTable.name,
          owner: gameMapsTable.ownerUserId,
        })
        .from(gameMapsTable)
        .where(inArray(gameMapsTable.id, ids)),
    ),
    loadLibrary("treasure", (ids) =>
      db
        .select({
          id: treasureHoardsTable.id,
          name: treasureHoardsTable.name,
          owner: treasureHoardsTable.ownerUserId,
        })
        .from(treasureHoardsTable)
        .where(inArray(treasureHoardsTable.id, ids)),
    ),
    loadLibrary("trap", (ids) =>
      db
        .select({
          id: trapsTable.id,
          name: trapsTable.name,
          owner: trapsTable.ownerUserId,
        })
        .from(trapsTable)
        .where(inArray(trapsTable.id, ids)),
    ),
    loadLibrary("table", (ids) =>
      db
        .select({
          id: randomTablesTable.id,
          name: randomTablesTable.name,
          owner: randomTablesTable.ownerUserId,
        })
        .from(randomTablesTable)
        .where(inArray(randomTablesTable.id, ids)),
    ),
    loadLibrary("quest", (ids) =>
      db
        .select({
          id: questsTable.id,
          name: questsTable.title,
          owner: questsTable.ownerUserId,
        })
        .from(questsTable)
        .where(inArray(questsTable.id, ids)),
    ),
    loadLibrary("puzzle", (ids) =>
      db
        .select({
          id: puzzlesTable.id,
          name: puzzlesTable.name,
          owner: puzzlesTable.ownerUserId,
        })
        .from(puzzlesTable)
        .where(inArray(puzzlesTable.id, ids)),
    ),
  ]);

  // Resolve compendium homebrew entries in a single query.
  const homebrewNames = new Map<string, string>();
  if (compendiumHomebrewIds.size) {
    const found = await db
      .select({
        id: compendiumEntriesTable.id,
        name: compendiumEntriesTable.name,
      })
      .from(compendiumEntriesTable)
      .where(inArray(compendiumEntriesTable.id, [...compendiumHomebrewIds]));
    for (const r of found) homebrewNames.set(r.id, r.name);
  }

  const out: ResolvedFavorite[] = [];
  for (const row of rows) {
    if (row.entityType === "compendium") {
      const [category, ...rest] = row.entityId.split(":");
      const entryId = rest.join(":");
      if (!category || !entryId) continue;
      const official = getOfficialEntry(
        category as CompendiumCategory,
        entryId,
      );
      const name = official?.name ?? homebrewNames.get(entryId);
      if (!name) continue;
      out.push({
        id: row.id,
        type: "compendium",
        refId: entryId,
        category,
        name,
        kind: COMPENDIUM_KIND[category] ?? "Entry",
      });
    } else {
      const name = libraryNames.get(`${row.entityType}:${row.entityId}`);
      if (!name) continue;
      out.push({
        id: row.id,
        type: row.entityType,
        refId: row.entityId,
        category: null,
        name,
        kind: LIBRARY_KIND[row.entityType],
      });
    }
  }
  return out;
}

router.get("/favorites", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(favoritesTable)
    .where(eq(favoritesTable.userId, userId))
    .orderBy(favoritesTable.createdAt);
  // Newest first.
  rows.reverse();
  const resolved = await resolveFavorites(userId, rows);
  res.json(ListFavoritesResponse.parse(resolved));
});

router.post("/favorites", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = AddFavoriteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { type, refId } = parsed.data;
  const category = parsed.data.category ?? null;
  if (type === "compendium" && (!category || !isCompendiumCategory(category))) {
    res.status(400).json({ error: "A valid category is required for compendium favorites" });
    return;
  }
  await provisionUser(userId);
  const entityId = toEntityId(type, refId, category);
  await db
    .insert(favoritesTable)
    .values({ userId, entityType: type, entityId })
    .onConflictDoNothing();
  const [row] = await db
    .select()
    .from(favoritesTable)
    .where(
      and(
        eq(favoritesTable.userId, userId),
        eq(favoritesTable.entityType, type),
        eq(favoritesTable.entityId, entityId),
      ),
    );
  if (!row) {
    res.status(404).json({ error: "Favorite not found" });
    return;
  }
  const [resolved] = await resolveFavorites(userId, [row]);
  if (!resolved) {
    // The referenced entity does not exist or is not owned by the user.
    await db.delete(favoritesTable).where(eq(favoritesTable.id, row.id));
    res.status(404).json({ error: "Item not found" });
    return;
  }
  res.status(201).json(ListFavoritesResponseItem.parse(resolved));
});

router.delete("/favorites", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = RemoveFavoriteQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { type, refId } = parsed.data;
  const category = parsed.data.category ?? null;
  const entityId = toEntityId(type, refId, category);
  await db
    .delete(favoritesTable)
    .where(
      and(
        eq(favoritesTable.userId, userId),
        eq(favoritesTable.entityType, type),
        eq(favoritesTable.entityId, entityId),
      ),
    );
  res.sendStatus(204);
});

export default router;
