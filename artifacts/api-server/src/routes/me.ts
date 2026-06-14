import { Router, type IRouter } from "express";
import { eq, desc, inArray } from "drizzle-orm";
import {
  db,
  sessionsTable,
  sessionMembersTable,
  charactersTable,
  inventoryItemsTable,
} from "@workspace/db";
import { GetMeResponse, GetDashboardResponse } from "@workspace/api-zod";
import { currentUserId, provisionUser } from "../lib/auth";
import { buildSessionDto } from "../lib/dnd/sessionService";
import { toApiCharacter } from "../lib/dnd/mappers";

const router: IRouter = Router();

router.get("/me", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const user = await provisionUser(userId);
  res.json(
    GetMeResponse.parse({
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      avatarUrl: user.avatarUrl,
    }),
  );
});

router.get("/dashboard", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  await provisionUser(userId);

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

  const sessionDtos = await Promise.all(
    sessions.map((s) => buildSessionDto(s, userId)),
  );

  const characterRows = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.userId, userId))
    .orderBy(desc(charactersTable.createdAt));

  const characterIds = characterRows.map((c) => c.id);
  const items = characterIds.length
    ? await db
        .select()
        .from(inventoryItemsTable)
        .where(inArray(inventoryItemsTable.characterId, characterIds))
    : [];

  const characters = characterRows.map((c) =>
    toApiCharacter(
      c,
      items.filter((i) => i.characterId === c.id),
    ),
  );

  res.json(
    GetDashboardResponse.parse({
      sessionCount: sessionDtos.length,
      dmSessionCount: sessionDtos.filter((s) => s.role === "dm").length,
      characterCount: characters.length,
      recentSessions: sessionDtos.slice(0, 6),
      characters,
    }),
  );
});

export default router;
