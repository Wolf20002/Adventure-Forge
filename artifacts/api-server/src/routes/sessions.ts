import { Router, type IRouter } from "express";
import { eq, asc, desc, inArray } from "drizzle-orm";
import {
  db,
  sessionsTable,
  sessionMembersTable,
  chatMessagesTable,
  charactersTable,
  inventoryItemsTable,
  initiativeEntriesTable,
  usersTable,
} from "@workspace/db";
import {
  CreateSessionBody,
  UpdateSessionBody,
  UpdateSessionParams,
  GetSessionParams,
  DeleteSessionParams,
  JoinSessionBody,
  ListSessionsResponse,
  GetSessionResponse,
  UpdateSessionResponse,
  JoinSessionResponse,
  ListSessionMembersParams,
  ListSessionMembersResponse,
  ListSessionCharactersParams,
  ListSessionCharactersResponse,
  ListMessagesParams,
  ListMessagesResponse,
  ListMessagesResponseItem,
  CreateMessageParams,
  CreateMessageBody,
  RollDiceParams,
  RollDiceBody,
  ListInitiativeParams,
  ListInitiativeResponse,
  ListInitiativeResponseItem,
  AddInitiativeEntryParams,
  AddInitiativeEntryBody,
  AdvanceInitiativeParams,
  AdvanceInitiativeResponse,
} from "@workspace/api-zod";
import { currentUserId, provisionUser } from "../lib/auth";
import { buildSessionDto, isSessionMember } from "../lib/dnd/sessionService";
import {
  toApiMessage,
  toApiMember,
  toApiCharacter,
  toApiInitiative,
} from "../lib/dnd/mappers";
import { rollDice, generateInviteCode, DiceNotationError } from "../lib/dnd/rules";
import { emitToSession, emitToUser } from "../lib/socket";
import { detectLocationKeyword, generateNpc } from "../lib/ai/gm";
import { logger } from "../lib/logger";

const router: IRouter = Router();

/**
 * When a chat message mentions a location (tavern, smithy, temple, ...),
 * generate a fitting NPC in the background and push it to the DM as a
 * suggestion via the "npc_suggestion" socket event. Best-effort: any AI
 * failure is logged and swallowed so chat is never blocked.
 */
function maybeSuggestNpc(sessionId: string, content: string): void {
  const keyword = detectLocationKeyword(content);
  if (!keyword) return;
  void (async () => {
    try {
      const session = await loadSession(sessionId);
      if (!session) return;
      const npc = await generateNpc(
        `Create an NPC a party might meet at a ${keyword}.`,
        `Location: ${keyword}`,
      );
      emitToUser(session.dmUserId, "npc_suggestion", {
        sessionId,
        locationKeyword: keyword,
        npc,
      });
    } catch (err) {
      logger.warn({ err, sessionId, keyword }, "NPC suggestion generation failed");
    }
  })();
}

async function loadSession(sessionId: string) {
  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, sessionId));
  return session ?? null;
}

router.get("/sessions", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const memberships = await db
    .select()
    .from(sessionMembersTable)
    .where(eq(sessionMembersTable.userId, userId));
  const sessionIds = memberships.map((m) => m.sessionId);
  const sessions = sessionIds.length
    ? await db
        .select()
        .from(sessionsTable)
        .where(inArray(sessionsTable.id, sessionIds))
    : [];
  sessions.sort(
    (a, b) =>
      (b.updatedAt ?? b.createdAt).getTime() -
      (a.updatedAt ?? a.createdAt).getTime(),
  );
  const dtos = await Promise.all(sessions.map((s) => buildSessionDto(s, userId)));
  res.json(ListSessionsResponse.parse(dtos));
});

router.post("/sessions", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);
  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  let inviteCode = generateInviteCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const [existing] = await db
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.inviteCode, inviteCode));
    if (!existing) break;
    inviteCode = generateInviteCode();
  }

  const [session] = await db
    .insert(sessionsTable)
    .values({
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      inviteCode,
      dmUserId: userId,
    })
    .returning();

  await db.insert(sessionMembersTable).values({
    sessionId: session.id,
    userId,
    role: "dm",
  });

  const dto = await buildSessionDto(session, userId);
  res.status(201).json(GetSessionResponse.parse(dto));
});

router.post("/sessions/join", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);
  const parsed = JoinSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const code = parsed.data.inviteCode.trim().toUpperCase();
  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.inviteCode, code));
  if (!session) {
    res.status(404).json({ error: "No session found for that invite code" });
    return;
  }

  const existingMembers = await db
    .select()
    .from(sessionMembersTable)
    .where(eq(sessionMembersTable.sessionId, session.id));
  const already = existingMembers.find((m) => m.userId === userId);

  let characterId = parsed.data.characterId ?? null;
  if (characterId) {
    const [character] = await db
      .select()
      .from(charactersTable)
      .where(eq(charactersTable.id, characterId));
    if (!character || character.userId !== userId) {
      res
        .status(400)
        .json({ error: "That character does not belong to you" });
      return;
    }
    await db
      .update(charactersTable)
      .set({ sessionId: session.id })
      .where(eq(charactersTable.id, characterId));
  }

  if (already) {
    if (characterId) {
      await db
        .update(sessionMembersTable)
        .set({ characterId })
        .where(eq(sessionMembersTable.id, already.id));
    }
  } else if (session.dmUserId !== userId) {
    await db.insert(sessionMembersTable).values({
      sessionId: session.id,
      userId,
      role: "player",
      characterId,
    });
  }

  const dto = await buildSessionDto(session, userId);
  emitToSession(session.id, "members:update", { sessionId: session.id });
  res.json(JoinSessionResponse.parse(dto));
});

router.get("/sessions/:sessionId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = GetSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const session = await loadSession(params.data.sessionId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  if (!(await isSessionMember(session.id, userId))) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const dto = await buildSessionDto(session, userId);
  res.json(GetSessionResponse.parse(dto));
});

router.patch("/sessions/:sessionId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const session = await loadSession(params.data.sessionId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  if (session.dmUserId !== userId) {
    res.status(403).json({ error: "Only the DM can update this session" });
    return;
  }
  const updates: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined)
    updates.description = parsed.data.description;
  const [updated] = await db
    .update(sessionsTable)
    .set(updates)
    .where(eq(sessionsTable.id, session.id))
    .returning();
  const dto = await buildSessionDto(updated, userId);
  res.json(UpdateSessionResponse.parse(dto));
});

router.delete("/sessions/:sessionId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteSessionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const session = await loadSession(params.data.sessionId);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  if (session.dmUserId !== userId) {
    res.status(403).json({ error: "Only the DM can delete this session" });
    return;
  }
  await db
    .delete(sessionMembersTable)
    .where(eq(sessionMembersTable.sessionId, session.id));
  await db
    .delete(chatMessagesTable)
    .where(eq(chatMessagesTable.sessionId, session.id));
  await db
    .delete(initiativeEntriesTable)
    .where(eq(initiativeEntriesTable.sessionId, session.id));
  await db
    .update(charactersTable)
    .set({ sessionId: null })
    .where(eq(charactersTable.sessionId, session.id));
  await db.delete(sessionsTable).where(eq(sessionsTable.id, session.id));
  res.sendStatus(204);
});

router.get("/sessions/:sessionId/members", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = ListSessionMembersParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!(await isSessionMember(params.data.sessionId, userId))) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const members = await db
    .select()
    .from(sessionMembersTable)
    .where(eq(sessionMembersTable.sessionId, params.data.sessionId))
    .orderBy(asc(sessionMembersTable.joinedAt));

  const userIds = members.map((m) => m.userId);
  const characterIds = members
    .map((m) => m.characterId)
    .filter((id): id is string => id != null);
  const users = userIds.length
    ? await db.select().from(usersTable).where(inArray(usersTable.id, userIds))
    : [];
  const characters = characterIds.length
    ? await db
        .select()
        .from(charactersTable)
        .where(inArray(charactersTable.id, characterIds))
    : [];

  const dtos = members.map((m) => {
    const user = users.find((u) => u.id === m.userId);
    const character = characters.find((c) => c.id === m.characterId);
    return toApiMember(
      m,
      user?.displayName ?? "Adventurer",
      character?.name ?? null,
    );
  });
  res.json(ListSessionMembersResponse.parse(dtos));
});

router.get("/sessions/:sessionId/party", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = ListSessionCharactersParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!(await isSessionMember(params.data.sessionId, userId))) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const characterRows = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.sessionId, params.data.sessionId));
  const characterIds = characterRows.map((c) => c.id);
  const items = characterIds.length
    ? await db
        .select()
        .from(inventoryItemsTable)
        .where(inArray(inventoryItemsTable.characterId, characterIds))
    : [];
  const ownerIds = characterRows.map((c) => c.userId);
  const owners = ownerIds.length
    ? await db.select().from(usersTable).where(inArray(usersTable.id, ownerIds))
    : [];

  const dtos = characterRows.map((c) =>
    toApiCharacter(
      c,
      items.filter((i) => i.characterId === c.id),
      owners.find((o) => o.id === c.userId)?.displayName ?? null,
    ),
  );
  res.json(ListSessionCharactersResponse.parse(dtos));
});

router.get("/sessions/:sessionId/messages", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = ListMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!(await isSessionMember(params.data.sessionId, userId))) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const messages = await db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.sessionId, params.data.sessionId))
    .orderBy(asc(chatMessagesTable.createdAt));
  res.json(ListMessagesResponse.parse(messages.map(toApiMessage)));
});

router.post("/sessions/:sessionId/messages", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = CreateMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (!(await isSessionMember(params.data.sessionId, userId))) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const user = await provisionUser(userId);
  const [message] = await db
    .insert(chatMessagesTable)
    .values({
      sessionId: params.data.sessionId,
      userId,
      authorName: user.displayName,
      content: parsed.data.content,
      kind: "text",
    })
    .returning();
  const dto = toApiMessage(message);
  emitToSession(params.data.sessionId, "message:new", dto);
  maybeSuggestNpc(params.data.sessionId, parsed.data.content);
  res.status(201).json(ListMessagesResponseItem.parse(dto));
});

router.post("/sessions/:sessionId/roll", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = RollDiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = RollDiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (!(await isSessionMember(params.data.sessionId, userId))) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const user = await provisionUser(userId);

  let result;
  try {
    result = rollDice(parsed.data.notation, parsed.data.label);
  } catch (err) {
    if (err instanceof DiceNotationError) {
      res.status(400).json({ error: err.message });
      return;
    }
    throw err;
  }

  const summary = result.label
    ? `${user.displayName} rolled ${result.label} (${result.notation}): ${result.total}`
    : `${user.displayName} rolled ${result.notation}: ${result.total}`;

  const [message] = await db
    .insert(chatMessagesTable)
    .values({
      sessionId: params.data.sessionId,
      userId,
      authorName: user.displayName,
      content: summary,
      kind: "roll",
      roll: result,
    })
    .returning();
  const dto = toApiMessage(message);
  emitToSession(params.data.sessionId, "message:new", dto);
  res.status(201).json(ListMessagesResponseItem.parse(dto));
});

router.get("/sessions/:sessionId/initiative", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = ListInitiativeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  if (!(await isSessionMember(params.data.sessionId, userId))) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const entries = await orderedInitiative(params.data.sessionId);
  res.json(ListInitiativeResponse.parse(entries.map(toApiInitiative)));
});

router.post(
  "/sessions/:sessionId/initiative",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = AddInitiativeEntryParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const parsed = AddInitiativeEntryBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const session = await loadSession(params.data.sessionId);
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (session.dmUserId !== userId) {
      res
        .status(403)
        .json({ error: "Only the DM can manage the initiative order" });
      return;
    }
    const [entry] = await db
      .insert(initiativeEntriesTable)
      .values({
        sessionId: session.id,
        name: parsed.data.name,
        initiative: parsed.data.initiative,
        characterId: parsed.data.characterId ?? null,
        currentHp: parsed.data.currentHp ?? null,
        maxHp: parsed.data.maxHp ?? null,
        armorClass: parsed.data.armorClass ?? null,
        isEnemy: parsed.data.isEnemy ?? false,
        conditions: parsed.data.conditions ?? [],
      })
      .returning();
    await resequence(session.id);
    await broadcastInitiative(session.id);
    res.status(201).json(ListInitiativeResponseItem.parse(toApiInitiative(entry)));
  },
);

router.post(
  "/sessions/:sessionId/initiative/advance",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = AdvanceInitiativeParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const session = await loadSession(params.data.sessionId);
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (session.dmUserId !== userId) {
      res
        .status(403)
        .json({ error: "Only the DM can advance initiative" });
      return;
    }
    const entries = await orderedInitiative(session.id);
    if (entries.length > 0) {
      const activeIndex = entries.findIndex((e) => e.isActive);
      const nextIndex =
        activeIndex < 0 ? 0 : (activeIndex + 1) % entries.length;
      for (let i = 0; i < entries.length; i++) {
        const shouldBeActive = i === nextIndex;
        if (entries[i].isActive !== shouldBeActive) {
          await db
            .update(initiativeEntriesTable)
            .set({ isActive: shouldBeActive })
            .where(eq(initiativeEntriesTable.id, entries[i].id));
        }
      }
    }
    const updated = await orderedInitiative(session.id);
    emitToSession(session.id, "initiative:update", updated.map(toApiInitiative));
    res.json(AdvanceInitiativeResponse.parse(updated.map(toApiInitiative)));
  },
);

async function orderedInitiative(sessionId: string) {
  return db
    .select()
    .from(initiativeEntriesTable)
    .where(eq(initiativeEntriesTable.sessionId, sessionId))
    .orderBy(
      asc(initiativeEntriesTable.sortOrder),
      desc(initiativeEntriesTable.initiative),
    );
}

async function resequence(sessionId: string) {
  const entries = await db
    .select()
    .from(initiativeEntriesTable)
    .where(eq(initiativeEntriesTable.sessionId, sessionId))
    .orderBy(desc(initiativeEntriesTable.initiative));
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].sortOrder !== i) {
      await db
        .update(initiativeEntriesTable)
        .set({ sortOrder: i })
        .where(eq(initiativeEntriesTable.id, entries[i].id));
    }
  }
}

async function broadcastInitiative(sessionId: string) {
  const entries = await orderedInitiative(sessionId);
  emitToSession(sessionId, "initiative:update", entries.map(toApiInitiative));
}

export { broadcastInitiative };
export default router;
