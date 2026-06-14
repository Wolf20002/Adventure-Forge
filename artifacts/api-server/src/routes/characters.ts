import { Router, type IRouter } from "express";
import { eq, desc, asc, inArray } from "drizzle-orm";
import {
  db,
  charactersTable,
  inventoryItemsTable,
  sessionsTable,
  usersTable,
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
import { abilityModifier } from "../lib/dnd/rules";
import { CLASSES, RACES } from "../lib/dnd/referenceData";

const router: IRouter = Router();

async function loadItems(characterIds: string[]) {
  if (!characterIds.length) return [];
  return db
    .select()
    .from(inventoryItemsTable)
    .where(inArray(inventoryItemsTable.characterId, characterIds));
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
  const classRef = CLASSES.find(
    (c) => c.name.toLowerCase() === data.className.toLowerCase(),
  );
  const raceRef = RACES.find(
    (r) => r.name.toLowerCase() === data.race.toLowerCase(),
  );
  const conMod = abilityModifier(data.constitution);
  const computedHp =
    data.maxHp != null && data.maxHp > 0
      ? data.maxHp
      : Math.max(1, (classRef?.hitDie ?? 8) + conMod);
  const speed = data.speed ?? raceRef?.speed ?? 30;

  const [character] = await db
    .insert(charactersTable)
    .values({
      userId,
      name: data.name,
      race: data.race,
      className: data.className,
      background: data.background,
      alignment: data.alignment ?? null,
      level: data.level ?? 1,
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
    "className",
    "background",
    "alignment",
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
    "backstory",
    "portraitUrl",
    "sessionId",
  ] as const;
  for (const field of fields) {
    if (d[field] !== undefined) updates[field] = d[field];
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
