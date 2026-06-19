import { Router, type IRouter } from "express";
import { eq, and, desc, asc, inArray } from "drizzle-orm";
import {
  db,
  charactersTable,
  inventoryItemsTable,
  sessionsTable,
  usersTable,
  compendiumEntriesTable,
} from "@workspace/db";
import {
  CreateCharacterBody,
  GetCharacterParams,
  GetCharacterResponse,
  UpdateCharacterParams,
  UpdateCharacterBody,
  UpdateCharacterResponse,
  DeleteCharacterParams,
  ListCharactersResponse,
  ListInventoryParams,
  ListInventoryResponse,
  AddInventoryItemParams,
  AddInventoryItemBody,
  ListInventoryResponseItem,
} from "@workspace/api-zod";
import { currentUserId, provisionUser } from "../lib/auth";
import { toApiCharacter, toApiInventoryItem } from "../lib/dnd/mappers";
import { abilityModifier, computeMaxHp } from "../lib/dnd/rules";
import { validateBuild, type EntryPools } from "../lib/dnd/validation";
import { resolveRaceRef } from "../lib/dnd/content";
import type { CompendiumEntry } from "../lib/dnd/srd";

const router: IRouter = Router();

async function loadItems(characterIds: string[]) {
  if (!characterIds.length) return [];
  return db
    .select()
    .from(inventoryItemsTable)
    .where(inArray(inventoryItemsTable.characterId, characterIds));
}

const POOL_CATEGORIES = [
  "races",
  "subraces",
  "classes",
  "subclasses",
  "backgrounds",
  "spells",
  "feats",
] as const;

/**
 * Loads the user's homebrew compendium entries so validation accepts the same
 * pool the builder offers (SRD + homebrew), not SRD alone.
 */
async function loadHomebrewPools(userId: string): Promise<EntryPools> {
  const rows = await db
    .select()
    .from(compendiumEntriesTable)
    .where(
      and(
        eq(compendiumEntriesTable.userId, userId),
        inArray(compendiumEntriesTable.category, [...POOL_CATEGORIES]),
      ),
    );
  const pools: EntryPools = {};
  for (const cat of POOL_CATEGORIES) {
    pools[cat] = rows
      .filter((r) => r.category === cat)
      .map((r): CompendiumEntry => {
        const data = (r.data ?? {}) as Record<string, unknown>;
        return {
          id: r.id,
          category: cat,
          name: r.name,
          source: "homebrew",
          level: typeof data.level === "number" ? data.level : undefined,
          classes: Array.isArray(data.classes)
            ? (data.classes as unknown[]).filter(
                (c): c is string => typeof c === "string",
              )
            : undefined,
          data,
        };
      });
  }
  return pools;
}

router.get("/characters", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.userId, userId))
    .orderBy(desc(charactersTable.createdAt));
  const items = await loadItems(rows.map((r) => r.id));
  const dtos = rows.map((r) =>
    toApiCharacter(
      r,
      items.filter((i) => i.characterId === r.id),
    ),
  );
  res.json(ListCharactersResponse.parse(dtos));
});

router.post("/characters", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);
  const parsed = CreateCharacterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = parsed.data;
  const level = data.level ?? 1;

  const pools = await loadHomebrewPools(userId);
  const raceRef = resolveRaceRef(data.race, pools);
  const validation = validateBuild({
    race: data.race,
    subrace: data.subrace ?? null,
    className: data.className,
    subclass: data.subclass ?? null,
    background: data.background,
    level,
    abilityScoreMethod: data.abilityScoreMethod ?? null,
    strength: data.strength,
    dexterity: data.dexterity,
    constitution: data.constitution,
    intelligence: data.intelligence,
    wisdom: data.wisdom,
    charisma: data.charisma,
    skillProficiencies: data.skillProficiencies ?? [],
    savingThrowProficiencies: data.savingThrowProficiencies ?? [],
    feats: data.feats ?? [],
    cantrips: data.cantrips ?? [],
    spells: data.spells ?? [],
  }, pools);
  if (!validation.valid) {
    res.status(400).json({ error: validation.errors.join(" ") });
    return;
  }

  const conMod = abilityModifier(data.constitution);
  const computedHp =
    data.maxHp != null && data.maxHp > 0
      ? data.maxHp
      : computeMaxHp(data.className, level, conMod);
  const speed = data.speed ?? raceRef?.speed ?? 30;

  const [character] = await db
    .insert(charactersTable)
    .values({
      userId,
      name: data.name,
      race: data.race,
      subrace: data.subrace ?? null,
      className: data.className,
      subclass: data.subclass ?? null,
      background: data.background,
      alignment: data.alignment ?? null,
      gender: data.gender ?? null,
      abilityScoreMethod: data.abilityScoreMethod ?? null,
      level,
      strength: data.strength,
      dexterity: data.dexterity,
      constitution: data.constitution,
      intelligence: data.intelligence,
      wisdom: data.wisdom,
      charisma: data.charisma,
      maxHp: computedHp,
      currentHp: computedHp,
      tempHp: 0,
      speed,
      skillProficiencies: data.skillProficiencies ?? [],
      savingThrowProficiencies: data.savingThrowProficiencies ?? [],
      feats: data.feats ?? [],
      cantrips: data.cantrips ?? [],
      spells: data.spells ?? [],
      backstory: data.backstory ?? null,
      portraitUrl: data.portraitUrl ?? null,
    })
    .returning();

  res.status(201).json(GetCharacterResponse.parse(toApiCharacter(character, [])));
});

async function loadCharacterForView(characterId: string, userId: string) {
  const [character] = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.id, characterId));
  if (!character) return { character: null, allowed: false };
  if (character.userId === userId) return { character, allowed: true };
  if (character.sessionId) {
    const [session] = await db
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.id, character.sessionId));
    if (session && session.dmUserId === userId) {
      return { character, allowed: true };
    }
  }
  return { character, allowed: false };
}

router.get("/characters/:characterId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = GetCharacterParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { character, allowed } = await loadCharacterForView(
    params.data.characterId,
    userId,
  );
  if (!character || !allowed) {
    res.status(404).json({ error: "Character not found" });
    return;
  }
  const items = await loadItems([character.id]);
  const [owner] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, character.userId));
  res.json(
    GetCharacterResponse.parse(
      toApiCharacter(character, items, owner?.displayName ?? null),
    ),
  );
});

router.patch("/characters/:characterId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateCharacterParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateCharacterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [character] = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.id, params.data.characterId));
  if (!character || character.userId !== userId) {
    res.status(404).json({ error: "Character not found" });
    return;
  }

  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  const fields = [
    "name",
    "race",
    "subrace",
    "className",
    "subclass",
    "background",
    "alignment",
    "gender",
    "abilityScoreMethod",
    "level",
    "strength",
    "dexterity",
    "constitution",
    "intelligence",
    "wisdom",
    "charisma",
    "maxHp",
    "currentHp",
    "tempHp",
    "speed",
    "skillProficiencies",
    "savingThrowProficiencies",
    "feats",
    "cantrips",
    "spells",
    "backstory",
    "portraitUrl",
    "sessionId",
  ] as const;
  for (const field of fields) {
    if (d[field] !== undefined) updates[field] = d[field];
  }

  // Re-validate against SRD rules whenever a build-affecting field changes
  // (e.g. level-up). Cosmetic/state-only edits (HP, name, portrait) skip this.
  const buildFields = [
    "race",
    "subrace",
    "className",
    "subclass",
    "background",
    "level",
    "strength",
    "dexterity",
    "constitution",
    "intelligence",
    "wisdom",
    "charisma",
    "skillProficiencies",
    "savingThrowProficiencies",
    "feats",
    "cantrips",
    "spells",
  ] as const;
  const buildChanged = buildFields.some((f) => d[f] !== undefined);

  if (buildChanged) {
    const pick = <K extends (typeof buildFields)[number]>(key: K) =>
      d[key] !== undefined ? d[key] : (character[key] as (typeof character)[K]);
    const nextLevel = pick("level") as number;

    // Single-class progression: level may only advance one step at a time.
    if (nextLevel > character.level + 1) {
      res.status(400).json({
        error: `Level can only increase by one at a time (from ${character.level} to ${character.level + 1}).`,
      });
      return;
    }

    const merged = {
      race: pick("race") as string,
      subrace: pick("subrace") as string | null,
      className: pick("className") as string,
      subclass: pick("subclass") as string | null,
      background: pick("background") as string,
      level: nextLevel,
      // ASIs/feats legitimately push finals beyond the creation method, so the
      // standard-array/point-buy reconstruction check is skipped here; ranges,
      // skills, subclass gating, and spell legality are still enforced.
      abilityScoreMethod: null,
      strength: pick("strength") as number,
      dexterity: pick("dexterity") as number,
      constitution: pick("constitution") as number,
      intelligence: pick("intelligence") as number,
      wisdom: pick("wisdom") as number,
      charisma: pick("charisma") as number,
      skillProficiencies: pick("skillProficiencies") as string[],
      savingThrowProficiencies: pick("savingThrowProficiencies") as string[],
      feats: pick("feats") as string[],
      cantrips: pick("cantrips") as string[],
      spells: pick("spells") as string[],
    };
    const pools = await loadHomebrewPools(userId);
    const validation = validateBuild(merged, pools);
    if (!validation.valid) {
      res.status(400).json({ error: validation.errors.join(" ") });
      return;
    }

    // On level-up, derive HP authoritatively from rules (post-ASI CON applies
    // retroactively across all levels) rather than trusting the client.
    if (nextLevel > character.level) {
      const newMax = computeMaxHp(
        merged.className,
        nextLevel,
        abilityModifier(merged.constitution),
      );
      const gain = Math.max(0, newMax - character.maxHp);
      updates.maxHp = newMax;
      updates.currentHp = character.currentHp + gain;
    }
  }

  const [updated] = await db
    .update(charactersTable)
    .set(updates)
    .where(eq(charactersTable.id, character.id))
    .returning();
  const items = await loadItems([updated.id]);
  res.json(
    UpdateCharacterResponse.parse(toApiCharacter(updated, items)),
  );
});

router.delete("/characters/:characterId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteCharacterParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [character] = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.id, params.data.characterId));
  if (!character || character.userId !== userId) {
    res.status(404).json({ error: "Character not found" });
    return;
  }
  await db
    .delete(inventoryItemsTable)
    .where(eq(inventoryItemsTable.characterId, character.id));
  await db.delete(charactersTable).where(eq(charactersTable.id, character.id));
  res.sendStatus(204);
});

router.get(
  "/characters/:characterId/inventory",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = ListInventoryParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const { character, allowed } = await loadCharacterForView(
      params.data.characterId,
      userId,
    );
    if (!character || !allowed) {
      res.status(404).json({ error: "Character not found" });
      return;
    }
    const items = await db
      .select()
      .from(inventoryItemsTable)
      .where(eq(inventoryItemsTable.characterId, character.id))
      .orderBy(asc(inventoryItemsTable.createdAt));
    res.json(ListInventoryResponse.parse(items.map(toApiInventoryItem)));
  },
);

router.post(
  "/characters/:characterId/inventory",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = AddInventoryItemParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = AddInventoryItemBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [character] = await db
      .select()
      .from(charactersTable)
      .where(eq(charactersTable.id, params.data.characterId));
    if (!character || character.userId !== userId) {
      res.status(404).json({ error: "Character not found" });
      return;
    }
    const d = parsed.data;
    const [item] = await db
      .insert(inventoryItemsTable)
      .values({
        characterId: character.id,
        name: d.name,
        itemType: d.itemType,
        quantity: d.quantity ?? 1,
        equipped: d.equipped ?? false,
        description: d.description ?? null,
        weight: d.weight ?? null,
        armorClass: d.armorClass ?? null,
        armorClassBonus: d.armorClassBonus ?? null,
        maxDexBonus: d.maxDexBonus ?? null,
        damage: d.damage ?? null,
        damageType: d.damageType ?? null,
        properties: d.properties ?? [],
      })
      .returning();
    res
      .status(201)
      .json(ListInventoryResponseItem.parse(toApiInventoryItem(item)));
  },
);

export default router;
