import { Router, type IRouter } from "express";
import { eq, and, desc, asc, isNull } from "drizzle-orm";
import {
  db,
  npcsTable,
  adventureHooksTable,
  settlementsTable,
  libraryEncountersTable,
  treasureHoardsTable,
  trapsTable,
  randomTablesTable,
  questsTable,
  puzzlesTable,
  gameMapsTable,
  mapTokensTable,
} from "@workspace/db";
import type { DrawingShape, LootCache } from "@workspace/db";
import {
  ListLibraryNpcsResponse,
  ListLibraryNpcsResponseItem,
  SaveLibraryNpcBody,
  GenerateLibraryNpcBody,
  GenerateLibraryNpcResponse,
  UpdateLibraryNpcParams,
  UpdateLibraryNpcBody,
  UpdateLibraryNpcResponse,
  DeleteLibraryNpcParams,
  GenerateLibraryNpcPortraitParams,
  GenerateLibraryNpcPortraitBody,
  GenerateLibraryNpcPortraitResponse,
  GenerateEncounterMonsterArtParams,
  GenerateEncounterMonsterArtBody,
  GenerateEncounterMonsterArtResponse,
  ListLibraryEncountersResponse,
  ListLibraryEncountersResponseItem,
  SaveLibraryEncounterBody,
  GenerateLibraryEncounterBody,
  GenerateLibraryEncounterResponse,
  DeleteLibraryEncounterParams,
  ListLibraryHooksResponse,
  ListLibraryHooksResponseItem,
  SaveLibraryHookBody,
  GenerateLibraryHooksBody,
  GenerateLibraryHooksResponse,
  DeleteLibraryHookParams,
  ListLibrarySettlementsResponse,
  ListLibrarySettlementsResponseItem,
  SaveLibrarySettlementBody,
  GenerateLibrarySettlementBody,
  GenerateLibrarySettlementResponse,
  DeleteLibrarySettlementParams,
  GenerateSettlementMapParams,
  GenerateSettlementTownImageParams,
  GenerateLibraryLocationDetailBody,
  GenerateLibraryLocationDetailResponse,
  ListLibraryMapsResponse,
  GenerateLibraryMapBody,
  DeleteLibraryMapParams,
  ListLibraryTreasuresResponse,
  ListLibraryTreasuresResponseItem,
  SaveLibraryTreasureBody,
  GenerateLibraryTreasureBody,
  GenerateLibraryTreasureResponse,
  DeleteLibraryTreasureParams,
  ListLibraryTrapsResponse,
  ListLibraryTrapsResponseItem,
  SaveLibraryTrapBody,
  GenerateLibraryTrapBody,
  GenerateLibraryTrapResponse,
  DeleteLibraryTrapParams,
  ListLibraryTablesResponse,
  ListLibraryTablesResponseItem,
  SaveLibraryTableBody,
  GenerateLibraryTableBody,
  GenerateLibraryTableResponse,
  DeleteLibraryTableParams,
  ListLibraryQuestsResponse,
  ListLibraryQuestsResponseItem,
  SaveLibraryQuestBody,
  GenerateLibraryQuestBody,
  GenerateLibraryQuestResponse,
  DeleteLibraryQuestParams,
  ListLibraryPuzzlesResponse,
  ListLibraryPuzzlesResponseItem,
  SaveLibraryPuzzleBody,
  GenerateLibraryPuzzleBody,
  GenerateLibraryPuzzleResponse,
  DeleteLibraryPuzzleParams,
} from "@workspace/api-zod";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server";
import { currentUserId, provisionUser } from "../lib/auth";
import {
  toApiNpc,
  toApiHook,
  toApiSettlement,
  toApiEncounter,
  toApiMap,
  toApiTreasure,
  toApiTrap,
  toApiTable,
  toApiQuest,
  toApiPuzzle,
} from "../lib/dnd/mappers";
import { ObjectStorageService } from "../lib/objectStorage";
import { AiError } from "../lib/ai";
import { loadHomebrewContentPool } from "../lib/ai/contentPool";
import {
  generateNpc,
  generateEncounter,
  generateHooks,
  generateSettlement,
  generateLocationDetail,
  generateMapPlan,
  generateTreasure,
  generateTrap,
  generateRandomTable,
  generateQuest,
  generatePuzzle,
  buildMapBackgroundPrompt,
  buildMonsterTokenPrompt,
  buildTownImagePrompt,
  buildPortraitPrompt,
  type MapPlanLocation,
} from "../lib/ai/gm";
import { enrichEncounter, normalizeLoot } from "../lib/dnd/statblocks";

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

// --- Personal NPC library -------------------------------------------------

router.get("/library/npcs", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(npcsTable)
    .where(eq(npcsTable.ownerUserId, userId))
    .orderBy(desc(npcsTable.createdAt));
  res.json(ListLibraryNpcsResponse.parse(rows.map(toApiNpc)));
});

router.post("/library/npcs/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryNpcBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const contextParts: string[] = [];
  if (parsed.data.locationType)
    contextParts.push(`Location: ${parsed.data.locationType}`);
  if (parsed.data.partyLevel != null)
    contextParts.push(`Party level: ${parsed.data.partyLevel}`);
  if (parsed.data.tone) contextParts.push(`Tone: ${parsed.data.tone}`);
  try {
    const pool = parsed.data.includeHomebrew
      ? await loadHomebrewContentPool()
      : undefined;
    const npc = await generateNpc(
      parsed.data.prompt,
      contextParts.join("\n") || undefined,
      pool,
    );
    res.json(GenerateLibraryNpcResponse.parse(npc));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/npcs", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibraryNpcBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(npcsTable)
    .values({
      ownerUserId: userId,
      name: d.name,
      race: d.race,
      role: d.role,
      challengeRating: d.challengeRating,
      abilityScores: d.abilityScores,
      inventory: d.inventory,
      personality: d.personality,
      background: d.background,
      wares: d.wares ?? [],
      services: d.services ?? [],
      disposition: d.disposition ?? "neutral",
      source: d.source ?? "manual",
      locationKeyword: d.locationKeyword ?? null,
      portraitUrl: d.portraitUrl ?? null,
    })
    .returning();
  res.status(201).json(ListLibraryNpcsResponseItem.parse(toApiNpc(row)));
});

router.patch("/library/npcs/:npcId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateLibraryNpcParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateLibraryNpcBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [npc] = await db
    .select()
    .from(npcsTable)
    .where(eq(npcsTable.id, params.data.npcId));
  if (!npc || npc.ownerUserId !== userId) {
    res.status(404).json({ error: "NPC not found" });
    return;
  }
  const [updated] = await db
    .update(npcsTable)
    .set({ disposition: parsed.data.disposition })
    .where(eq(npcsTable.id, npc.id))
    .returning();
  res.json(UpdateLibraryNpcResponse.parse(toApiNpc(updated)));
});

router.post(
  "/library/npcs/:npcId/portrait",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateLibraryNpcPortraitParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateLibraryNpcPortraitBody.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [npc] = await db
      .select()
      .from(npcsTable)
      .where(eq(npcsTable.id, params.data.npcId));
    if (!npc || npc.ownerUserId !== userId) {
      res.status(404).json({ error: "NPC not found" });
      return;
    }
    const description =
      parsed.data.description?.trim() ||
      [npc.name, npc.race, npc.role, npc.personality]
        .filter(Boolean)
        .join(", ");

    let buffer: Buffer;
    try {
      buffer = await generateImageBuffer(
        buildPortraitPrompt(description),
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
      req.log.error({ err }, "Failed to store library NPC portrait");
      res.status(502).json({
        error: "The portrait was generated but could not be saved.",
      });
      return;
    }

    const [updated] = await db
      .update(npcsTable)
      .set({ portraitUrl: objectPath })
      .where(eq(npcsTable.id, npc.id))
      .returning();
    res.json(GenerateLibraryNpcPortraitResponse.parse(toApiNpc(updated)));
  },
);

router.delete("/library/npcs/:npcId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteLibraryNpcParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [npc] = await db
    .select()
    .from(npcsTable)
    .where(eq(npcsTable.id, params.data.npcId));
  if (!npc || npc.ownerUserId !== userId) {
    res.status(404).json({ error: "NPC not found" });
    return;
  }
  await db.delete(npcsTable).where(eq(npcsTable.id, npc.id));
  res.sendStatus(204);
});

// --- Personal encounter library ------------------------------------------

router.get("/library/encounters", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(libraryEncountersTable)
    .where(eq(libraryEncountersTable.ownerUserId, userId))
    .orderBy(desc(libraryEncountersTable.createdAt));
  res.json(ListLibraryEncountersResponse.parse(rows.map(toApiEncounter)));
});

router.post("/library/encounters/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryEncounterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const encounter = await generateEncounter({
      partyLevel: parsed.data.partyLevel,
      partySize: parsed.data.partySize,
      terrain: parsed.data.terrain,
      difficulty: parsed.data.difficulty ?? "medium",
    });
    res.json(GenerateLibraryEncounterResponse.parse(enrichEncounter(encounter)));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/encounters", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibraryEncounterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(libraryEncountersTable)
    .values({
      ownerUserId: userId,
      name: d.name,
      // Stat blocks are re-derived from the compendium on view, so only the
      // monster reference (name/CR/count) plus any generated token art is
      // persisted.
      monsters: d.monsters.map((m) => ({
        name: m.name,
        challengeRating: m.challengeRating,
        count: m.count,
        artUrl: m.artUrl ?? undefined,
      })),
      tactics: d.tactics,
      flavor: d.flavor,
      xpReward: d.xpReward,
      loot: normalizeLoot(d.loot),
    })
    .returning();
  res
    .status(201)
    .json(ListLibraryEncountersResponseItem.parse(toApiEncounter(row)));
});

router.delete(
  "/library/encounters/:encounterId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = DeleteLibraryEncounterParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [row] = await db
      .select()
      .from(libraryEncountersTable)
      .where(eq(libraryEncountersTable.id, params.data.encounterId));
    if (!row || row.ownerUserId !== userId) {
      res.status(404).json({ error: "Encounter not found" });
      return;
    }
    await db
      .delete(libraryEncountersTable)
      .where(eq(libraryEncountersTable.id, row.id));
    res.sendStatus(204);
  },
);

router.post(
  "/library/encounters/:encounterId/monsters/:monsterIndex/art",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateEncounterMonsterArtParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateEncounterMonsterArtBody.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [row] = await db
      .select()
      .from(libraryEncountersTable)
      .where(eq(libraryEncountersTable.id, params.data.encounterId));
    if (!row || row.ownerUserId !== userId) {
      res.status(404).json({ error: "Encounter not found" });
      return;
    }
    const monsters = row.monsters ?? [];
    const index = params.data.monsterIndex;
    if (!Number.isInteger(index) || index < 0 || index >= monsters.length) {
      res.status(404).json({ error: "Encounter monster not found" });
      return;
    }
    const monster = monsters[index];

    let buffer: Buffer;
    try {
      buffer = await generateImageBuffer(
        buildMonsterTokenPrompt(monster.name, parsed.data.description),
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
      req.log.error({ err }, "Failed to store encounter monster art");
      res.status(502).json({
        error: "The art was generated but could not be saved.",
      });
      return;
    }

    const nextMonsters = monsters.map((m, i) =>
      i === index ? { ...m, artUrl: objectPath } : m,
    );
    const [updated] = await db
      .update(libraryEncountersTable)
      .set({ monsters: nextMonsters })
      .where(eq(libraryEncountersTable.id, row.id))
      .returning();
    res.json(
      GenerateEncounterMonsterArtResponse.parse(toApiEncounter(updated)),
    );
  },
);

// --- Personal adventure hook library -------------------------------------

router.get("/library/hooks", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(adventureHooksTable)
    .where(eq(adventureHooksTable.ownerUserId, userId))
    .orderBy(desc(adventureHooksTable.createdAt));
  res.json(ListLibraryHooksResponse.parse(rows.map(toApiHook)));
});

router.post("/library/hooks/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryHooksBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const result = await generateHooks(
      parsed.data.theme,
      parsed.data.recentEvents,
    );
    res.json(GenerateLibraryHooksResponse.parse(result.hooks));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/hooks", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibraryHookBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(adventureHooksTable)
    .values({
      ownerUserId: userId,
      title: d.title,
      premise: d.premise,
      keyNpcs: d.keyNpcs,
      consequence: d.consequence,
    })
    .returning();
  res.status(201).json(ListLibraryHooksResponseItem.parse(toApiHook(row)));
});

router.delete("/library/hooks/:hookId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteLibraryHookParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [hook] = await db
    .select()
    .from(adventureHooksTable)
    .where(eq(adventureHooksTable.id, params.data.hookId));
  if (!hook || hook.ownerUserId !== userId) {
    res.status(404).json({ error: "Hook not found" });
    return;
  }
  await db
    .delete(adventureHooksTable)
    .where(eq(adventureHooksTable.id, hook.id));
  res.sendStatus(204);
});

// --- Personal settlement library -----------------------------------------

router.get("/library/settlements", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(settlementsTable)
    .where(eq(settlementsTable.ownerUserId, userId))
    .orderBy(desc(settlementsTable.createdAt));
  res.json(ListLibrarySettlementsResponse.parse(rows.map(toApiSettlement)));
});

router.post(
  "/library/settlements/generate",
  async (req, res): Promise<void> => {
    currentUserId(req);
    const parsed = GenerateLibrarySettlementBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const pool = parsed.data.includeHomebrew
        ? await loadHomebrewContentPool()
        : undefined;
      const settlement = await generateSettlement(
        {
          description: parsed.data.description,
          size: parsed.data.size,
        },
        pool,
      );
      res.json(GenerateLibrarySettlementResponse.parse(settlement));
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
    }
  },
);

router.post("/library/locations/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryLocationDetailBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const detail = await generateLocationDetail({
      name: parsed.data.name,
      type: parsed.data.type,
      description: parsed.data.description,
      context: parsed.data.context,
    });
    res.json(GenerateLibraryLocationDetailResponse.parse(detail));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/settlements", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibrarySettlementBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(settlementsTable)
    .values({
      ownerUserId: userId,
      name: d.name,
      size: d.size,
      statistics: d.statistics,
      npcs: d.npcs,
      locations: d.locations,
      hooks: d.hooks,
    })
    .returning();
  res
    .status(201)
    .json(ListLibrarySettlementsResponseItem.parse(toApiSettlement(row)));
});

router.delete(
  "/library/settlements/:settlementId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = DeleteLibrarySettlementParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [settlement] = await db
      .select()
      .from(settlementsTable)
      .where(eq(settlementsTable.id, params.data.settlementId));
    if (!settlement || settlement.ownerUserId !== userId) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    // Remove the settlement-only battle map (and, via cascade, its tokens) so
    // no hidden map can resurface in the Map Library.
    await db
      .delete(gameMapsTable)
      .where(
        and(
          eq(gameMapsTable.settlementId, settlement.id),
          eq(gameMapsTable.ownerUserId, userId),
        ),
      );
    await db
      .delete(settlementsTable)
      .where(eq(settlementsTable.id, settlement.id));
    res.sendStatus(204);
  },
);

function settlementMapSize(size: string): "small" | "medium" | "large" {
  const s = size.toLowerCase();
  if (s === "hamlet" || s === "village") return "small";
  if (s === "city" || s === "metropolis") return "large";
  return "medium";
}

function buildSettlementMapDescription(
  settlement: typeof settlementsTable.$inferSelect,
): string {
  const locationNames = (settlement.locations ?? [])
    .map((l) => l.name)
    .filter(Boolean);
  return [
    `A battle map of ${settlement.name}, a ${settlement.size}, laid out for a tabletop encounter among its streets and key buildings.`,
    settlement.statistics?.notableFeature
      ? `Notable feature: ${settlement.statistics.notableFeature}.`
      : "",
    settlement.statistics?.defenses
      ? `Defenses: ${settlement.statistics.defenses}.`
      : "",
    locationNames.length > 0
      ? `Key locations: ${locationNames.slice(0, 6).join(", ")}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

router.post(
  "/library/settlements/:settlementId/map",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateSettlementMapParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [settlement] = await db
      .select()
      .from(settlementsTable)
      .where(eq(settlementsTable.id, params.data.settlementId));
    if (!settlement || settlement.ownerUserId !== userId) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    await provisionUser(userId);
    try {
      const { map } = await buildLibraryMap(
        userId,
        {
          description: buildSettlementMapDescription(settlement),
          level: 3,
          size: settlementMapSize(settlement.size),
          locations: (settlement.locations ?? [])
            .filter((l) => l.name)
            .map((l) => ({ name: l.name, type: l.type })),
          settlementId: settlement.id,
        },
        req.log,
      );
      const [updated] = await db
        .update(settlementsTable)
        .set({ mapId: map.id, mapPreviewUrl: map.backgroundUrl })
        .where(eq(settlementsTable.id, settlement.id))
        .returning();
      res.json(
        ListLibrarySettlementsResponseItem.parse(toApiSettlement(updated)),
      );
    } catch (err) {
      if (err instanceof AiError) {
        const { status, message } = aiErrorResponse(err);
        res.status(status).json({ error: message });
        return;
      }
      throw err;
    }
  },
);

router.post(
  "/library/settlements/:settlementId/town-image",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateSettlementTownImageParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [settlement] = await db
      .select()
      .from(settlementsTable)
      .where(eq(settlementsTable.id, params.data.settlementId));
    if (!settlement || settlement.ownerUserId !== userId) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    let townImageUrl: string;
    try {
      const buffer = await generateImageBuffer(
        buildTownImagePrompt({
          name: settlement.name,
          size: settlement.size,
          notableFeature: settlement.statistics?.notableFeature,
          economy: settlement.statistics?.economy,
          defenses: settlement.statistics?.defenses,
        }),
        "1024x1024",
      );
      townImageUrl = await uploadImageBuffer(buffer);
    } catch (err) {
      req.log.error({ err }, "Town image generation failed");
      res.status(502).json({
        error: "Could not generate the town image. Please try again.",
      });
      return;
    }
    const [updated] = await db
      .update(settlementsTable)
      .set({ townImageUrl })
      .where(eq(settlementsTable.id, settlement.id))
      .returning();
    res.json(ListLibrarySettlementsResponseItem.parse(toApiSettlement(updated)));
  },
);

// --- Personal battle map library -----------------------------------------

const MAP_SIZE_GRID: Record<string, { cols: number; rows: number }> = {
  small: { cols: 16, rows: 12 },
  medium: { cols: 22, rows: 15 },
  large: { cols: 30, rows: 20 },
};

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

router.get("/library/maps", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const maps = await db
    .select()
    .from(gameMapsTable)
    .where(
      and(
        eq(gameMapsTable.ownerUserId, userId),
        isNull(gameMapsTable.settlementId),
      ),
    )
    .orderBy(desc(gameMapsTable.createdAt));
  const result = await Promise.all(
    maps.map(async (map) => {
      const tokens = await db
        .select()
        .from(mapTokensTable)
        .where(eq(mapTokensTable.mapId, map.id))
        .orderBy(asc(mapTokensTable.createdAt));
      return toApiMap(map, tokens, true);
    }),
  );
  res.json(ListLibraryMapsResponse.parse(result));
});

async function buildLibraryMap(
  userId: string,
  input: {
    description: string;
    level: number;
    size: string;
    environment?: string;
    locations?: MapPlanLocation[];
    settlementId?: string;
  },
  log: { error: (obj: unknown, msg?: string) => void },
): Promise<{
  map: typeof gameMapsTable.$inferSelect;
  tokens: (typeof mapTokensTable.$inferSelect)[];
}> {
  const { description, level, size } = input;
  const { cols, rows } = MAP_SIZE_GRID[size] ?? MAP_SIZE_GRID.medium;
  const gridSize = 64;
  const width = cols * gridSize;
  const height = rows * gridSize;
  const environment =
    input.environment && input.environment.trim().length > 0
      ? input.environment.trim()
      : "(infer an appropriate environment from the description)";

  // 1. Plan the map with the AI. A failure here is fatal (it throws).
  const plan = await generateMapPlan({
    description,
    level,
    cols,
    rows,
    environment,
    locations: input.locations,
  });

  const clampRoom = (i: number) =>
    plan.rooms.length > 0
      ? plan.rooms[Math.max(0, Math.min(plan.rooms.length - 1, i))]
      : { label: "Area", x: 0, y: 0, w: cols, h: rows };

  // 2. Generate background art and per-group monster art in parallel.
  const backgroundPromise = generateImageBuffer(
    buildMapBackgroundPrompt(description, plan.environment || environment),
    "1024x1024",
  )
    .then(uploadImageBuffer)
    .catch((err) => {
      log.error({ err }, "Map background generation failed");
      return null as string | null;
    });

  const monsterArtPromises = plan.monsterGroups.map((g) =>
    generateImageBuffer(
      buildMonsterTokenPrompt(g.name, g.appearance),
      "1024x1024",
    )
      .then(uploadImageBuffer)
      .catch((err) => {
        log.error({ err, monster: g.name }, "Monster art failed");
        return null as string | null;
      }),
  );

  const [backgroundUrl, monsterArt] = await Promise.all([
    backgroundPromise,
    Promise.all(monsterArtPromises),
  ]);

  // 3. Build the room overlay (rectangles + labels) on the annotation layer.
  const annotations: DrawingShape[] = [];
  for (const room of plan.rooms) {
    const rx = room.x * gridSize;
    const ry = room.y * gridSize;
    annotations.push({
      id: crypto.randomUUID(),
      tool: "rect",
      points: [],
      x: rx,
      y: ry,
      width: room.w * gridSize,
      height: room.h * gridSize,
      color: "#38bdf8",
      strokeWidth: 3,
      filled: false,
    });
    annotations.push({
      id: crypto.randomUUID(),
      tool: "text",
      points: [],
      x: rx + 8,
      y: ry + 8,
      text: room.label,
      fontSize: 18,
      color: "#38bdf8",
      strokeWidth: 1,
    });
  }

  // 4. Build loot caches, positioned at the centre of their room.
  const lootCaches: LootCache[] = plan.lootCaches.map((cache) => {
    const room = clampRoom(cache.roomIndex);
    return {
      id: crypto.randomUUID(),
      label: cache.label,
      x: Math.round((room.x + room.w / 2) * gridSize),
      y: Math.round((room.y + room.h / 2) * gridSize),
      items: cache.items.map((it) => ({
        name: it.name,
        quantity: it.quantity,
        value: it.value,
      })),
    };
  });

  // 5. Persist the new library map (no session, owned by the user).
  const [map] = await db
    .insert(gameMapsTable)
    .values({
      ownerUserId: userId,
      settlementId: input.settlementId ?? null,
      name: plan.name || "Generated Map",
      backgroundUrl,
      gridType: "square",
      gridSize,
      gridVisible: true,
      width,
      height,
      annotations,
      lootCaches,
      isActive: false,
    })
    .returning();

  // 6. Monster tokens — placed within their room, with level-scaled HP and art.
  const tokenValues: (typeof mapTokensTable.$inferInsert)[] = [];
  plan.monsterGroups.forEach((group, gi) => {
    const room = clampRoom(group.roomIndex);
    const tokenSize = Math.max(1, Math.min(4, group.size || 1));
    const imageUrl = monsterArt[gi] ?? null;
    const count = Math.max(1, group.count || 1);
    const cellCenters: { x: number; y: number }[] = [];
    for (let cy = 0; cy + tokenSize <= room.h; cy += tokenSize) {
      for (let cx = 0; cx + tokenSize <= room.w; cx += tokenSize) {
        cellCenters.push({
          x: Math.round((room.x + cx + tokenSize / 2) * gridSize),
          y: Math.round((room.y + cy + tokenSize / 2) * gridSize),
        });
      }
    }
    const hp = Math.max(1, group.hp || 1);
    for (let n = 0; n < count; n++) {
      const center =
        cellCenters.length > 0
          ? cellCenters[n % cellCenters.length]
          : {
              x: Math.round((room.x + room.w / 2) * gridSize),
              y: Math.round((room.y + room.h / 2) * gridSize),
            };
      tokenValues.push({
        mapId: map.id,
        ownerUserId: userId,
        characterId: null,
        name: count > 1 ? `${group.name} ${n + 1}` : group.name,
        imageUrl,
        color: "#b91c1c",
        x: center.x,
        y: center.y,
        size: tokenSize,
        currentHp: hp,
        maxHp: hp,
        conditions: [],
        hiddenFromPlayers: true,
      });
    }
  });

  let createdTokens: (typeof mapTokensTable.$inferSelect)[] = [];
  if (tokenValues.length > 0) {
    createdTokens = await db
      .insert(mapTokensTable)
      .values(tokenValues)
      .returning();
  }

  return { map, tokens: createdTokens };
}

router.post("/library/maps/generate", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = GenerateLibraryMapBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  try {
    const { map, tokens } = await buildLibraryMap(userId, parsed.data, req.log);
    res.status(201).json(toApiMap(map, tokens, true));
  } catch (err) {
    if (err instanceof AiError) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
      return;
    }
    throw err;
  }
});

router.delete("/library/maps/:mapId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteLibraryMapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [map] = await db
    .select()
    .from(gameMapsTable)
    .where(eq(gameMapsTable.id, params.data.mapId));
  if (!map || map.ownerUserId !== userId) {
    res.status(404).json({ error: "Map not found" });
    return;
  }
  await db.delete(mapTokensTable).where(eq(mapTokensTable.mapId, map.id));
  await db
    .update(settlementsTable)
    .set({ mapId: null, mapPreviewUrl: null })
    .where(
      and(
        eq(settlementsTable.mapId, map.id),
        eq(settlementsTable.ownerUserId, userId),
      ),
    );
  await db.delete(gameMapsTable).where(eq(gameMapsTable.id, map.id));
  res.sendStatus(204);
});

// --- Personal treasure hoard library -------------------------------------

router.get("/library/treasures", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(treasureHoardsTable)
    .where(eq(treasureHoardsTable.ownerUserId, userId))
    .orderBy(desc(treasureHoardsTable.createdAt));
  res.json(ListLibraryTreasuresResponse.parse(rows.map(toApiTreasure)));
});

router.post("/library/treasures/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryTreasureBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const treasure = await generateTreasure({
      tier: parsed.data.tier,
      partyLevel: parsed.data.partyLevel ?? undefined,
      theme: parsed.data.theme || undefined,
    });
    res.json(GenerateLibraryTreasureResponse.parse(treasure));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/treasures", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibraryTreasureBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(treasureHoardsTable)
    .values({
      ownerUserId: userId,
      name: d.name,
      tier: d.tier,
      coins: d.coins,
      gems: d.gems,
      artObjects: d.artObjects,
      magicItems: d.magicItems,
    })
    .returning();
  res
    .status(201)
    .json(ListLibraryTreasuresResponseItem.parse(toApiTreasure(row)));
});

router.delete(
  "/library/treasures/:treasureId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = DeleteLibraryTreasureParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [row] = await db
      .select()
      .from(treasureHoardsTable)
      .where(eq(treasureHoardsTable.id, params.data.treasureId));
    if (!row || row.ownerUserId !== userId) {
      res.status(404).json({ error: "Treasure hoard not found" });
      return;
    }
    await db
      .delete(treasureHoardsTable)
      .where(eq(treasureHoardsTable.id, row.id));
    res.sendStatus(204);
  },
);

// --- Personal trap & hazard library --------------------------------------

router.get("/library/traps", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(trapsTable)
    .where(eq(trapsTable.ownerUserId, userId))
    .orderBy(desc(trapsTable.createdAt));
  res.json(ListLibraryTrapsResponse.parse(rows.map(toApiTrap)));
});

router.post("/library/traps/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryTrapBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const trap = await generateTrap({
      prompt: parsed.data.prompt,
      severity: parsed.data.severity || undefined,
      partyLevel: parsed.data.partyLevel ?? undefined,
    });
    res.json(GenerateLibraryTrapResponse.parse(trap));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/traps", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibraryTrapBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(trapsTable)
    .values({
      ownerUserId: userId,
      name: d.name,
      category: d.category,
      severity: d.severity,
      trigger: d.trigger,
      effect: d.effect,
      saveDcOrAttack: d.saveDcOrAttack,
      damage: d.damage,
      detection: d.detection,
      countermeasures: d.countermeasures,
      scaling: d.scaling,
    })
    .returning();
  res.status(201).json(ListLibraryTrapsResponseItem.parse(toApiTrap(row)));
});

router.delete("/library/traps/:trapId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteLibraryTrapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select()
    .from(trapsTable)
    .where(eq(trapsTable.id, params.data.trapId));
  if (!row || row.ownerUserId !== userId) {
    res.status(404).json({ error: "Trap not found" });
    return;
  }
  await db.delete(trapsTable).where(eq(trapsTable.id, row.id));
  res.sendStatus(204);
});

// --- Personal random table library ---------------------------------------

router.get("/library/tables", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(randomTablesTable)
    .where(eq(randomTablesTable.ownerUserId, userId))
    .orderBy(desc(randomTablesTable.createdAt));
  res.json(ListLibraryTablesResponse.parse(rows.map(toApiTable)));
});

router.post("/library/tables/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryTableBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const table = await generateRandomTable({
      region: parsed.data.region,
      tableType: parsed.data.tableType,
      dieSize: parsed.data.dieSize ?? 20,
    });
    res.json(GenerateLibraryTableResponse.parse(table));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/tables", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibraryTableBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(randomTablesTable)
    .values({
      ownerUserId: userId,
      name: d.name,
      tableType: d.tableType,
      region: d.region,
      dieSize: d.dieSize,
      entries: d.entries,
    })
    .returning();
  res.status(201).json(ListLibraryTablesResponseItem.parse(toApiTable(row)));
});

router.delete("/library/tables/:tableId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteLibraryTableParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select()
    .from(randomTablesTable)
    .where(eq(randomTablesTable.id, params.data.tableId));
  if (!row || row.ownerUserId !== userId) {
    res.status(404).json({ error: "Table not found" });
    return;
  }
  await db.delete(randomTablesTable).where(eq(randomTablesTable.id, row.id));
  res.sendStatus(204);
});

// --- Personal quest / adventure-arc library ------------------------------

router.get("/library/quests", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(questsTable)
    .where(eq(questsTable.ownerUserId, userId))
    .orderBy(desc(questsTable.createdAt));
  res.json(ListLibraryQuestsResponse.parse(rows.map(toApiQuest)));
});

router.post("/library/quests/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryQuestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const quest = await generateQuest({
      premise: parsed.data.premise,
      partyLevel: parsed.data.partyLevel ?? undefined,
      tone: parsed.data.tone || undefined,
    });
    res.json(GenerateLibraryQuestResponse.parse(quest));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/quests", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibraryQuestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(questsTable)
    .values({
      ownerUserId: userId,
      title: d.title,
      hook: d.hook,
      antagonist: d.antagonist,
      stages: d.stages,
      rewards: d.rewards,
    })
    .returning();
  res.status(201).json(ListLibraryQuestsResponseItem.parse(toApiQuest(row)));
});

router.delete("/library/quests/:questId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteLibraryQuestParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select()
    .from(questsTable)
    .where(eq(questsTable.id, params.data.questId));
  if (!row || row.ownerUserId !== userId) {
    res.status(404).json({ error: "Quest not found" });
    return;
  }
  await db.delete(questsTable).where(eq(questsTable.id, row.id));
  res.sendStatus(204);
});

// --- Personal puzzle library ---------------------------------------------

router.get("/library/puzzles", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(puzzlesTable)
    .where(eq(puzzlesTable.ownerUserId, userId))
    .orderBy(desc(puzzlesTable.createdAt));
  res.json(ListLibraryPuzzlesResponse.parse(rows.map(toApiPuzzle)));
});

router.post("/library/puzzles/generate", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateLibraryPuzzleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const puzzle = await generatePuzzle({
      prompt: parsed.data.prompt,
      difficulty: parsed.data.difficulty || undefined,
      puzzleType: parsed.data.puzzleType || undefined,
    });
    res.json(GenerateLibraryPuzzleResponse.parse(puzzle));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post("/library/puzzles", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = SaveLibraryPuzzleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await provisionUser(userId);
  const d = parsed.data;
  const [row] = await db
    .insert(puzzlesTable)
    .values({
      ownerUserId: userId,
      name: d.name,
      puzzleType: d.puzzleType,
      difficulty: d.difficulty,
      theme: d.theme,
      setup: d.setup,
      solution: d.solution,
      hints: d.hints,
      skillChecks: d.skillChecks,
      successOutcome: d.successOutcome,
      failureConsequence: d.failureConsequence,
    })
    .returning();
  res.status(201).json(ListLibraryPuzzlesResponseItem.parse(toApiPuzzle(row)));
});

router.delete("/library/puzzles/:puzzleId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteLibraryPuzzleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select()
    .from(puzzlesTable)
    .where(eq(puzzlesTable.id, params.data.puzzleId));
  if (!row || row.ownerUserId !== userId) {
    res.status(404).json({ error: "Puzzle not found" });
    return;
  }
  await db.delete(puzzlesTable).where(eq(puzzlesTable.id, row.id));
  res.sendStatus(204);
});

export default router;
