import { Router, type IRouter } from "express";
import { eq, asc, desc } from "drizzle-orm";
import {
  db,
  sessionsTable,
  chatMessagesTable,
  charactersTable,
  npcsTable,
  sessionRecapsTable,
  adventureHooksTable,
  settlementsTable,
  gameMapsTable,
  mapTokensTable,
} from "@workspace/db";
import type { DrawingShape, LootCache } from "@workspace/db";
import {
  GenerateRecapParams,
  ListRecapsParams,
  ListRecapsResponse,
  ListRecapsResponseItem,
  UpdateRecapParams,
  UpdateRecapBody,
  UpdateRecapResponse,
  DeleteRecapParams,
  ListNpcsParams,
  ListNpcsResponse,
  ListNpcsResponseItem,
  SaveNpcParams,
  SaveNpcBody,
  GenerateNpcParams,
  GenerateNpcBody,
  GenerateNpcResponse,
  DeleteNpcParams,
  GenerateEncounterParams,
  GenerateEncounterBody,
  GenerateEncounterResponse,
  ListHooksParams,
  ListHooksResponse,
  ListHooksResponseItem,
  SaveHookParams,
  SaveHookBody,
  GenerateHooksParams,
  GenerateHooksBody,
  GenerateHooksResponse,
  DeleteHookParams,
  ListSettlementsParams,
  ListSettlementsResponse,
  ListSettlementsResponseItem,
  SaveSettlementParams,
  SaveSettlementBody,
  GenerateSettlementParams,
  GenerateSettlementBody,
  GenerateSettlementResponse,
  DeleteSettlementParams,
  GenerateLocationDetailParams,
  GenerateLocationDetailBody,
  GenerateLocationDetailResponse,
  GenerateBackgroundBody,
  GenerateBackgroundResponse,
  GeneratePortraitParams,
  GeneratePortraitBody,
  GeneratePortraitResponse,
  GenerateMapParams,
  GenerateMapBody,
  GenerateArtBody,
  GenerateArtResponse,
  GenerateMagicItemBody,
  GenerateMagicItemResponse,
  GenerateSettlementNpcPortraitParams,
  GenerateSettlementNpcPortraitBody,
  GenerateSettlementNpcPortraitResponse,
  GenerateSettlementNpcDetailsParams,
  GenerateSettlementNpcDetailsResponse,
  GenerateSettlementLocationDetailsParams,
  GenerateSettlementLocationDetailsResponse,
} from "@workspace/api-zod";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server";
import { currentUserId } from "../lib/auth";
import {
  toApiNpc,
  toApiRecap,
  toApiHook,
  toApiSettlement,
  toApiMap,
} from "../lib/dnd/mappers";
import { ObjectStorageService } from "../lib/objectStorage";
import { AiError } from "../lib/ai";
import { emitToSession } from "../lib/socket";
import { loadHomebrewContentPool } from "../lib/ai/contentPool";
import {
  generateNpc,
  generateRecap,
  generateEncounter,
  generateHooks,
  generateSettlement,
  generateLocationDetail,
  generateBackground,
  buildPortraitPrompt,
  generateMapPlan,
  buildMapBackgroundPrompt,
  buildMonsterTokenPrompt,
  buildItemArtPrompt,
  generateMagicItem,
} from "../lib/ai/gm";
import { enrichEncounter } from "../lib/dnd/statblocks";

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

async function loadDmSession(sessionId: string | null, userId: string) {
  if (!sessionId) return { session: null, isDm: false };
  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, sessionId));
  if (!session) return { session: null, isDm: false };
  return { session, isDm: session.dmUserId === userId };
}

// --- Session Scribe (recaps) ---------------------------------------------

router.post("/sessions/:sessionId/recap", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = GenerateRecapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { session, isDm } = await loadDmSession(params.data.sessionId, userId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  if (!isDm) {
    res.status(403).json({ error: "Only the DM can generate recaps" });
    return;
  }
  const messages = await db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.sessionId, session.id))
    .orderBy(asc(chatMessagesTable.createdAt));
  if (messages.length === 0) {
    res.status(400).json({
      error: "There is no chat history yet to build a recap from.",
    });
    return;
  }
  const chatLog = messages
    .map((m) => `${m.authorName}: ${m.content}`)
    .join("\n");

  let generated;
  try {
    generated = await generateRecap(chatLog);
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
    return;
  }

  const [row] = await db
    .insert(sessionRecapsTable)
    .values({
      sessionId: session.id,
      title: generated.title,
      content: generated.content,
      notes: "",
    })
    .returning();
  res.status(201).json(ListRecapsResponseItem.parse(toApiRecap(row)));
});

router.get("/sessions/:sessionId/recaps", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = ListRecapsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { session, isDm } = await loadDmSession(params.data.sessionId, userId);
  if (!session || !isDm) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const rows = await db
    .select()
    .from(sessionRecapsTable)
    .where(eq(sessionRecapsTable.sessionId, session.id))
    .orderBy(desc(sessionRecapsTable.createdAt));
  res.json(ListRecapsResponse.parse(rows.map(toApiRecap)));
});

router.patch("/recaps/:recapId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateRecapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateRecapBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [recap] = await db
    .select()
    .from(sessionRecapsTable)
    .where(eq(sessionRecapsTable.id, params.data.recapId));
  if (!recap) {
    res.status(404).json({ error: "Recap not found" });
    return;
  }
  const { isDm } = await loadDmSession(recap.sessionId, userId);
  if (!isDm) {
    res.status(404).json({ error: "Recap not found" });
    return;
  }
  const updates: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;
  const [updated] = await db
    .update(sessionRecapsTable)
    .set(updates)
    .where(eq(sessionRecapsTable.id, recap.id))
    .returning();
  res.json(UpdateRecapResponse.parse(toApiRecap(updated)));
});

router.delete("/recaps/:recapId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteRecapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [recap] = await db
    .select()
    .from(sessionRecapsTable)
    .where(eq(sessionRecapsTable.id, params.data.recapId));
  if (!recap) {
    res.status(404).json({ error: "Recap not found" });
    return;
  }
  const { isDm } = await loadDmSession(recap.sessionId, userId);
  if (!isDm) {
    res.status(404).json({ error: "Recap not found" });
    return;
  }
  await db.delete(sessionRecapsTable).where(eq(sessionRecapsTable.id, recap.id));
  res.sendStatus(204);
});

// --- NPC generator + library ---------------------------------------------

router.get("/sessions/:sessionId/npcs", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = ListNpcsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { session, isDm } = await loadDmSession(params.data.sessionId, userId);
  if (!session || !isDm) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const rows = await db
    .select()
    .from(npcsTable)
    .where(eq(npcsTable.sessionId, session.id))
    .orderBy(desc(npcsTable.createdAt));
  res.json(ListNpcsResponse.parse(rows.map(toApiNpc)));
});

router.post(
  "/sessions/:sessionId/npcs/generate",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateNpcParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateNpcBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { session, isDm } = await loadDmSession(
      params.data.sessionId,
      userId,
    );
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (!isDm) {
      res.status(403).json({ error: "Only the DM can generate NPCs" });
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
      res.json(GenerateNpcResponse.parse(npc));
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
    }
  },
);

router.post("/sessions/:sessionId/npcs", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = SaveNpcParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = SaveNpcBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { session, isDm } = await loadDmSession(params.data.sessionId, userId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  if (!isDm) {
    res.status(403).json({ error: "Only the DM can save NPCs" });
    return;
  }
  const d = parsed.data;
  const [row] = await db
    .insert(npcsTable)
    .values({
      sessionId: session.id,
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
      source: d.source ?? "manual",
      locationKeyword: d.locationKeyword ?? null,
      portraitUrl: d.portraitUrl ?? null,
    })
    .returning();
  res.status(201).json(ListNpcsResponseItem.parse(toApiNpc(row)));
});

router.delete("/npcs/:npcId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteNpcParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [npc] = await db
    .select()
    .from(npcsTable)
    .where(eq(npcsTable.id, params.data.npcId));
  if (!npc) {
    res.status(404).json({ error: "NPC not found" });
    return;
  }
  const { isDm } = await loadDmSession(npc.sessionId, userId);
  if (!isDm) {
    res.status(404).json({ error: "NPC not found" });
    return;
  }
  await db.delete(npcsTable).where(eq(npcsTable.id, npc.id));
  res.sendStatus(204);
});

// --- Random encounter generator ------------------------------------------

router.post(
  "/sessions/:sessionId/encounter",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateEncounterParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateEncounterBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { session, isDm } = await loadDmSession(
      params.data.sessionId,
      userId,
    );
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (!isDm) {
      res.status(403).json({ error: "Only the DM can generate encounters" });
      return;
    }
    try {
      const encounter = await generateEncounter({
        partyLevel: parsed.data.partyLevel,
        partySize: parsed.data.partySize,
        terrain: parsed.data.terrain,
        difficulty: parsed.data.difficulty ?? "medium",
      });
      res.json(GenerateEncounterResponse.parse(enrichEncounter(encounter)));
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
    }
  },
);

// --- Adventure hooks -----------------------------------------------------

router.get("/sessions/:sessionId/hooks", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = ListHooksParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { session, isDm } = await loadDmSession(params.data.sessionId, userId);
  if (!session || !isDm) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const rows = await db
    .select()
    .from(adventureHooksTable)
    .where(eq(adventureHooksTable.sessionId, session.id))
    .orderBy(desc(adventureHooksTable.createdAt));
  res.json(ListHooksResponse.parse(rows.map(toApiHook)));
});

router.post(
  "/sessions/:sessionId/hooks/generate",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateHooksParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateHooksBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { session, isDm } = await loadDmSession(
      params.data.sessionId,
      userId,
    );
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (!isDm) {
      res.status(403).json({ error: "Only the DM can generate hooks" });
      return;
    }
    try {
      const result = await generateHooks(
        parsed.data.theme,
        parsed.data.recentEvents,
      );
      res.json(GenerateHooksResponse.parse(result.hooks));
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
    }
  },
);

router.post("/sessions/:sessionId/hooks", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = SaveHookParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = SaveHookBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { session, isDm } = await loadDmSession(params.data.sessionId, userId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  if (!isDm) {
    res.status(403).json({ error: "Only the DM can save hooks" });
    return;
  }
  const d = parsed.data;
  const [row] = await db
    .insert(adventureHooksTable)
    .values({
      sessionId: session.id,
      title: d.title,
      premise: d.premise,
      keyNpcs: d.keyNpcs,
      consequence: d.consequence,
    })
    .returning();
  res.status(201).json(ListHooksResponseItem.parse(toApiHook(row)));
});

router.delete("/hooks/:hookId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteHookParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [hook] = await db
    .select()
    .from(adventureHooksTable)
    .where(eq(adventureHooksTable.id, params.data.hookId));
  if (!hook) {
    res.status(404).json({ error: "Hook not found" });
    return;
  }
  const { isDm } = await loadDmSession(hook.sessionId, userId);
  if (!isDm) {
    res.status(404).json({ error: "Hook not found" });
    return;
  }
  await db
    .delete(adventureHooksTable)
    .where(eq(adventureHooksTable.id, hook.id));
  res.sendStatus(204);
});

// --- Settlement generator ------------------------------------------------

router.get(
  "/sessions/:sessionId/settlements",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = ListSettlementsParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const { session, isDm } = await loadDmSession(
      params.data.sessionId,
      userId,
    );
    if (!session || !isDm) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    const rows = await db
      .select()
      .from(settlementsTable)
      .where(eq(settlementsTable.sessionId, session.id))
      .orderBy(desc(settlementsTable.createdAt));
    res.json(ListSettlementsResponse.parse(rows.map(toApiSettlement)));
  },
);

router.post(
  "/sessions/:sessionId/settlements/generate",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateSettlementParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateSettlementBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { session, isDm } = await loadDmSession(
      params.data.sessionId,
      userId,
    );
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (!isDm) {
      res.status(403).json({ error: "Only the DM can generate settlements" });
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
      res.json(GenerateSettlementResponse.parse(settlement));
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
    }
  },
);

router.post(
  "/sessions/:sessionId/locations/generate",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateLocationDetailParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateLocationDetailBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { session, isDm } = await loadDmSession(
      params.data.sessionId,
      userId,
    );
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (!isDm) {
      res
        .status(403)
        .json({ error: "Only the DM can generate location details" });
      return;
    }
    try {
      const detail = await generateLocationDetail({
        name: parsed.data.name,
        type: parsed.data.type,
        description: parsed.data.description,
        context: parsed.data.context,
      });
      res.json(GenerateLocationDetailResponse.parse(detail));
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
    }
  },
);

router.post(
  "/sessions/:sessionId/settlements",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = SaveSettlementParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = SaveSettlementBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { session, isDm } = await loadDmSession(
      params.data.sessionId,
      userId,
    );
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (!isDm) {
      res.status(403).json({ error: "Only the DM can save settlements" });
      return;
    }
    const d = parsed.data;
    const [row] = await db
      .insert(settlementsTable)
      .values({
        sessionId: session.id,
        name: d.name,
        size: d.size,
        statistics: d.statistics,
        npcs: d.npcs,
        locations: d.locations,
        hooks: d.hooks,
      })
      .returning();
    res.status(201).json(ListSettlementsResponseItem.parse(toApiSettlement(row)));
  },
);

router.delete(
  "/settlements/:settlementId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = DeleteSettlementParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [settlement] = await db
      .select()
      .from(settlementsTable)
      .where(eq(settlementsTable.id, params.data.settlementId));
    if (!settlement) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    const { isDm } = await loadDmSession(settlement.sessionId, userId);
    if (!isDm) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    await db
      .delete(settlementsTable)
      .where(eq(settlementsTable.id, settlement.id));
    res.sendStatus(204);
  },
);

router.post(
  "/settlements/:settlementId/npcs/:npcIndex/portrait",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateSettlementNpcPortraitParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateSettlementNpcPortraitBody.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [settlement] = await db
      .select()
      .from(settlementsTable)
      .where(eq(settlementsTable.id, params.data.settlementId));
    if (!settlement) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    // Dual ownership: library settlements are owned directly; session
    // settlements are owned by the session DM.
    const ownsLibrary = settlement.ownerUserId === userId;
    const { isDm } = await loadDmSession(settlement.sessionId, userId);
    if (!ownsLibrary && !isDm) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    const npcs = settlement.npcs ?? [];
    const index = params.data.npcIndex;
    if (!Number.isInteger(index) || index < 0 || index >= npcs.length) {
      res.status(404).json({ error: "Settlement NPC not found" });
      return;
    }
    const npc = npcs[index];
    const description =
      parsed.data.description?.trim() ||
      [npc.name, npc.race, npc.role, npc.description].filter(Boolean).join(", ");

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
      req.log.error({ err }, "Failed to store settlement NPC portrait");
      res.status(502).json({
        error: "The portrait was generated but could not be saved.",
      });
      return;
    }

    const nextNpcs = npcs.map((n, i) =>
      i === index ? { ...n, portraitUrl: objectPath } : n,
    );
    const [updated] = await db
      .update(settlementsTable)
      .set({ npcs: nextNpcs })
      .where(eq(settlementsTable.id, settlement.id))
      .returning();
    res.json(
      GenerateSettlementNpcPortraitResponse.parse(toApiSettlement(updated)),
    );
  },
);

// Generate and persist a settlement NPC's full stat block on first expand. If the
// NPC already has saved details, return the settlement unchanged so re-viewing
// never triggers a regeneration.
router.post(
  "/settlements/:settlementId/npcs/:npcIndex/details",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateSettlementNpcDetailsParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [settlement] = await db
      .select()
      .from(settlementsTable)
      .where(eq(settlementsTable.id, params.data.settlementId));
    if (!settlement) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    // Dual ownership: library settlements are owned directly; session
    // settlements are owned by the session DM.
    const ownsLibrary = settlement.ownerUserId === userId;
    const { isDm } = await loadDmSession(settlement.sessionId, userId);
    if (!ownsLibrary && !isDm) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    const npcs = settlement.npcs ?? [];
    const index = params.data.npcIndex;
    if (!Number.isInteger(index) || index < 0 || index >= npcs.length) {
      res.status(404).json({ error: "Settlement NPC not found" });
      return;
    }
    const npc = npcs[index];
    if (npc.details) {
      res.json(
        GenerateSettlementNpcDetailsResponse.parse(toApiSettlement(settlement)),
      );
      return;
    }

    const prompt = `${npc.name}, a ${npc.race} ${npc.role}. ${npc.description}`;
    const context = `${settlement.name} (${settlement.size})`;
    let generated;
    try {
      generated = await generateNpc(prompt, context);
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
      return;
    }

    const details = {
      challengeRating: generated.challengeRating,
      abilityScores: generated.abilityScores,
      inventory: generated.inventory,
      personality: generated.personality,
      background: generated.background,
      wares: generated.wares,
      services: generated.services,
    };
    const nextNpcs = npcs.map((n, i) =>
      i === index ? { ...n, details } : n,
    );
    const [updated] = await db
      .update(settlementsTable)
      .set({ npcs: nextNpcs })
      .where(eq(settlementsTable.id, settlement.id))
      .returning();
    res.json(
      GenerateSettlementNpcDetailsResponse.parse(toApiSettlement(updated)),
    );
  },
);

// Generate and persist a settlement location's detail write-up on first expand.
// If the location already has saved details, return the settlement unchanged so
// re-viewing never triggers a regeneration.
router.post(
  "/settlements/:settlementId/locations/:locationIndex/details",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateSettlementLocationDetailsParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [settlement] = await db
      .select()
      .from(settlementsTable)
      .where(eq(settlementsTable.id, params.data.settlementId));
    if (!settlement) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    // Dual ownership: library settlements are owned directly; session
    // settlements are owned by the session DM.
    const ownsLibrary = settlement.ownerUserId === userId;
    const { isDm } = await loadDmSession(settlement.sessionId, userId);
    if (!ownsLibrary && !isDm) {
      res.status(404).json({ error: "Settlement not found" });
      return;
    }
    const locations = settlement.locations ?? [];
    const index = params.data.locationIndex;
    if (!Number.isInteger(index) || index < 0 || index >= locations.length) {
      res.status(404).json({ error: "Settlement location not found" });
      return;
    }
    const location = locations[index];
    if (location.details) {
      res.json(
        GenerateSettlementLocationDetailsResponse.parse(
          toApiSettlement(settlement),
        ),
      );
      return;
    }

    let generated;
    try {
      generated = await generateLocationDetail({
        name: location.name,
        type: location.type,
        description: location.description,
        context: `${settlement.name} (${settlement.size})`,
      });
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
      return;
    }

    const details = {
      atmosphere: generated.atmosphere,
      whoIsHere: generated.whoIsHere,
      pointsOfInterest: generated.pointsOfInterest,
      secrets: generated.secrets,
    };
    const nextLocations = locations.map((l, i) =>
      i === index ? { ...l, details } : l,
    );
    const [updated] = await db
      .update(settlementsTable)
      .set({ locations: nextLocations })
      .where(eq(settlementsTable.id, settlement.id))
      .returning();
    res.json(
      GenerateSettlementLocationDetailsResponse.parse(toApiSettlement(updated)),
    );
  },
);

// --- Character background + portrait --------------------------------------

async function loadOwnedCharacter(characterId: string, userId: string) {
  const [character] = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.id, characterId));
  if (!character) return { character: null, owned: false };
  return { character, owned: character.userId === userId };
}

router.post(
  "/characters/background",
  async (req, res): Promise<void> => {
    const parsed = GenerateBackgroundBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const result = await generateBackground({
        race: parsed.data.race,
        className: parsed.data.className,
        personality: parsed.data.personality,
        tone: parsed.data.tone,
        name: parsed.data.name,
        gender: parsed.data.gender,
      });
      res.json(GenerateBackgroundResponse.parse(result));
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
    }
  },
);

router.post(
  "/characters/:characterId/portrait",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GeneratePortraitParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GeneratePortraitBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { character, owned } = await loadOwnedCharacter(
      params.data.characterId,
      userId,
    );
    if (!character || !owned) {
      res.status(404).json({ error: "Character not found" });
      return;
    }

    let buffer: Buffer;
    try {
      buffer = await generateImageBuffer(
        buildPortraitPrompt(parsed.data.description),
        "1024x1024",
      );
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
      return;
    }

    let objectPath: string;
    try {
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const putResponse = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        body: new Uint8Array(buffer),
      });
      if (!putResponse.ok) {
        throw new Error(`Upload failed with status ${putResponse.status}`);
      }
      objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
    } catch (err) {
      req.log.error({ err }, "Failed to store generated portrait");
      res.status(502).json({
        error: "The portrait was generated but could not be saved.",
      });
      return;
    }

    const [updated] = await db
      .update(charactersTable)
      .set({ portraitUrl: objectPath })
      .where(eq(charactersTable.id, character.id))
      .returning();
    res.json(
      GeneratePortraitResponse.parse({ portraitUrl: updated.portraitUrl }),
    );
  },
);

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

router.post("/ai/art", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateArtBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { kind, subject } = parsed.data;
  const prompt =
    kind === "portrait"
      ? buildPortraitPrompt(subject)
      : kind === "token"
        ? buildMonsterTokenPrompt(subject)
        : buildItemArtPrompt(subject);

  let buffer: Buffer;
  try {
    buffer = await generateImageBuffer(prompt, "1024x1024");
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
    return;
  }

  let url: string;
  try {
    url = await uploadImageBuffer(buffer);
  } catch (err) {
    req.log.error({ err }, "Failed to store generated art");
    res.status(502).json({
      error: "The art was generated but could not be saved.",
    });
    return;
  }
  res.json(GenerateArtResponse.parse({ url }));
});

router.post("/ai/magic-item", async (req, res): Promise<void> => {
  currentUserId(req);
  const parsed = GenerateMagicItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  try {
    const item = await generateMagicItem({
      description: parsed.data.description,
      rarity: parsed.data.rarity,
      level: parsed.data.level,
    });
    res.json(GenerateMagicItemResponse.parse(item));
  } catch (err) {
    const { status, message } = aiErrorResponse(err);
    res.status(status).json({ error: message });
  }
});

router.post(
  "/sessions/:sessionId/maps/generate",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = GenerateMapParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = GenerateMapBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [session] = await db
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.id, params.data.sessionId));
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (session.dmUserId !== userId) {
      res.status(403).json({ error: "Only the DM can generate maps" });
      return;
    }

    const { description, level, size } = parsed.data;
    const { cols, rows } = MAP_SIZE_GRID[size] ?? MAP_SIZE_GRID.medium;
    const gridSize = 64;
    const width = cols * gridSize;
    const height = rows * gridSize;
    const environment =
      parsed.data.environment && parsed.data.environment.trim().length > 0
        ? parsed.data.environment.trim()
        : "(infer an appropriate environment from the description)";

    // 1. Plan the map with the AI. A failure here is fatal — there is nothing
    //    to build without a plan.
    let plan;
    try {
      plan = await generateMapPlan({
        description,
        level,
        cols,
        rows,
        environment,
      });
    } catch (err) {
      const { status, message } = aiErrorResponse(err);
      res.status(status).json({ error: message });
      return;
    }

    const clampRoom = (i: number) =>
      plan.rooms.length > 0
        ? plan.rooms[Math.max(0, Math.min(plan.rooms.length - 1, i))]
        : { label: "Area", x: 0, y: 0, w: cols, h: rows };

    // 2. Generate background art and per-group monster art in parallel.
    //    Image failures degrade gracefully — the map is still built.
    const backgroundPromise = generateImageBuffer(
      buildMapBackgroundPrompt(description, plan.environment || environment),
      "1024x1024",
    )
      .then(uploadImageBuffer)
      .catch((err) => {
        req.log.error({ err }, "Map background generation failed");
        return null as string | null;
      });

    const monsterArtPromises = plan.monsterGroups.map((g) =>
      generateImageBuffer(
        buildMonsterTokenPrompt(g.name, g.appearance),
        "1024x1024",
      )
        .then(uploadImageBuffer)
        .catch((err) => {
          req.log.error({ err, monster: g.name }, "Monster art failed");
          return null as string | null;
        }),
    );

    const [backgroundUrl, monsterArt] = await Promise.all([
      backgroundPromise,
      Promise.all(monsterArtPromises),
    ]);

    // 3. Build the room overlay (rectangles + labels) on the DM annotation
    //    layer so it never leaks the underlying terrain to players.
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

    // 4. Build DM-only loot caches, positioned at the centre of their room.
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

    // 5. Deactivate other maps and persist the new one.
    await db
      .update(gameMapsTable)
      .set({ isActive: false })
      .where(eq(gameMapsTable.sessionId, session.id));
    const [map] = await db
      .insert(gameMapsTable)
      .values({
        sessionId: session.id,
        name: plan.name || "Generated Map",
        backgroundUrl,
        gridType: "square",
        gridSize,
        gridVisible: true,
        width,
        height,
        annotations,
        lootCaches,
        isActive: true,
      })
      .returning();

    // 6. Party characters get a token along the bottom edge.
    const partyCharacters = await db
      .select()
      .from(charactersTable)
      .where(eq(charactersTable.sessionId, session.id))
      .orderBy(asc(charactersTable.createdAt));
    const tokenValues: (typeof mapTokensTable.$inferInsert)[] = [];
    const step = Math.round(gridSize * 1.5);
    partyCharacters.forEach((c, i) => {
      tokenValues.push({
        mapId: map.id,
        sessionId: session.id,
        characterId: c.id,
        name: c.name,
        imageUrl: c.portraitUrl ?? null,
        color: "#2563eb",
        x: Math.round(gridSize / 2) + step * i,
        y: height - Math.round(gridSize / 2),
        size: 1,
        currentHp: c.currentHp,
        maxHp: c.maxHp,
        conditions: [],
        hiddenFromPlayers: false,
      });
    });

    // 7. Monster tokens — hidden from players, placed within their room,
    //    with level-scaled HP and AI art.
    plan.monsterGroups.forEach((group, gi) => {
      const room = clampRoom(group.roomIndex);
      const tokenSize = Math.max(1, Math.min(4, group.size || 1));
      const imageUrl = monsterArt[gi] ?? null;
      const count = Math.max(1, group.count || 1);
      // Distribute tokens across the room's cells.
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
          sessionId: session.id,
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

    emitToSession(session.id, "map:update", {
      sessionId: session.id,
      mapId: map.id,
    });
    res.status(201).json(toApiMap(map, createdTokens, true));
  },
);

export default router;
