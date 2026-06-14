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
} from "@workspace/db";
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
  GenerateBackgroundBody,
  GenerateBackgroundResponse,
  GeneratePortraitParams,
  GeneratePortraitBody,
  GeneratePortraitResponse,
} from "@workspace/api-zod";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server";
import { currentUserId } from "../lib/auth";
import { toApiNpc, toApiRecap, toApiHook } from "../lib/dnd/mappers";
import { ObjectStorageService } from "../lib/objectStorage";
import { AiError } from "../lib/ai";
import {
  generateNpc,
  generateRecap,
  generateEncounter,
  generateHooks,
  generateBackground,
  buildPortraitPrompt,
} from "../lib/ai/gm";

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

async function loadDmSession(sessionId: string, userId: string) {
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
      const npc = await generateNpc(
        parsed.data.prompt,
        contextParts.join("\n") || undefined,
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
      source: d.source ?? "manual",
      locationKeyword: d.locationKeyword ?? null,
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
      res.json(GenerateEncounterResponse.parse(encounter));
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

export default router;
