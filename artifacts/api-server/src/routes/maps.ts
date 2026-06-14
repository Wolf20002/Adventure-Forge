import { Router, type IRouter } from "express";
import { eq, asc } from "drizzle-orm";
import {
  db,
  sessionsTable,
  gameMapsTable,
  mapTokensTable,
  charactersTable,
} from "@workspace/db";
import {
  ListMapsParams,
  CreateMapParams,
  CreateMapBody,
  GetMapParams,
  UpdateMapParams,
  UpdateMapBody,
  DeleteMapParams,
  AddMapTokenParams,
  AddMapTokenBody,
  UpdateMapTokenParams,
  UpdateMapTokenBody,
  DeleteMapTokenParams,
  DuplicateMapTokenParams,
} from "@workspace/api-zod";
import { currentUserId } from "../lib/auth";
import { isSessionMember } from "../lib/dnd/sessionService";
import { toApiMap, toApiToken } from "../lib/dnd/mappers";
import { emitToSession } from "../lib/socket";

const router: IRouter = Router();

async function loadMap(mapId: string) {
  const [map] = await db
    .select()
    .from(gameMapsTable)
    .where(eq(gameMapsTable.id, mapId));
  return map ?? null;
}

async function loadSession(sessionId: string) {
  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, sessionId));
  return session ?? null;
}

async function tokensForMap(mapId: string) {
  return db
    .select()
    .from(mapTokensTable)
    .where(eq(mapTokensTable.mapId, mapId))
    .orderBy(asc(mapTokensTable.createdAt));
}

function emitMapUpdate(sessionId: string, mapId: string) {
  emitToSession(sessionId, "map:update", { sessionId, mapId });
}

router.get("/sessions/:sessionId/maps", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = ListMapsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const session = await loadSession(params.data.sessionId);
  if (!session || !(await isSessionMember(session.id, userId))) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const isDm = session.dmUserId === userId;
  const maps = await db
    .select()
    .from(gameMapsTable)
    .where(eq(gameMapsTable.sessionId, session.id))
    .orderBy(asc(gameMapsTable.createdAt));
  const dtos = await Promise.all(
    maps.map(async (m) => {
      const tokens = await tokensForMap(m.id);
      const visible = isDm
        ? tokens
        : tokens.filter((t) => !t.hiddenFromPlayers);
      return toApiMap(m, visible, isDm);
    }),
  );
  res.json(dtos);
});

router.post("/sessions/:sessionId/maps", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = CreateMapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateMapBody.safeParse(req.body);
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
    res.status(403).json({ error: "Only the DM can create maps" });
    return;
  }
  await db
    .update(gameMapsTable)
    .set({ isActive: false })
    .where(eq(gameMapsTable.sessionId, session.id));
  const gridSize = parsed.data.gridSize ?? 64;
  const [map] = await db
    .insert(gameMapsTable)
    .values({
      sessionId: session.id,
      name: parsed.data.name,
      backgroundUrl: parsed.data.backgroundUrl ?? null,
      gridType: parsed.data.gridType ?? "square",
      gridSize,
      gridVisible: parsed.data.gridVisible ?? true,
      width: parsed.data.width ?? 1600,
      height: parsed.data.height ?? 1000,
      isActive: true,
    })
    .returning();

  // Player characters automatically get a token on the new map.
  const partyCharacters = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.sessionId, session.id))
    .orderBy(asc(charactersTable.createdAt));
  let createdTokens: typeof mapTokensTable.$inferSelect[] = [];
  if (partyCharacters.length > 0) {
    const step = Math.round(gridSize * 1.5);
    createdTokens = await db
      .insert(mapTokensTable)
      .values(
        partyCharacters.map((c, i) => ({
          mapId: map.id,
          sessionId: session.id,
          characterId: c.id,
          name: c.name,
          imageUrl: c.portraitUrl ?? null,
          color: "#2563eb",
          x: Math.round(gridSize / 2) + step * i,
          y: Math.round(gridSize / 2),
          size: 1,
          currentHp: c.currentHp,
          maxHp: c.maxHp,
          conditions: [],
          hiddenFromPlayers: false,
        })),
      )
      .returning();
  }

  emitMapUpdate(session.id, map.id);
  res.status(201).json(toApiMap(map, createdTokens));
});

router.get("/maps/:mapId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = GetMapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const map = await loadMap(params.data.mapId);
  if (!map || !(await isSessionMember(map.sessionId, userId))) {
    res.status(404).json({ error: "Map not found" });
    return;
  }
  const session = await loadSession(map.sessionId);
  const isDm = session?.dmUserId === userId;
  const tokens = await tokensForMap(map.id);
  const visible = isDm ? tokens : tokens.filter((t) => !t.hiddenFromPlayers);
  res.json(toApiMap(map, visible, isDm));
});

router.patch("/maps/:mapId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateMapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateMapBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const map = await loadMap(params.data.mapId);
  if (!map) {
    res.status(404).json({ error: "Map not found" });
    return;
  }
  const session = await loadSession(map.sessionId);
  if (!session || session.dmUserId !== userId) {
    res.status(403).json({ error: "Only the DM can update maps" });
    return;
  }
  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  if (d.name !== undefined) updates.name = d.name;
  if (d.backgroundUrl !== undefined) updates.backgroundUrl = d.backgroundUrl;
  if (d.gridType !== undefined) updates.gridType = d.gridType;
  if (d.gridSize !== undefined) updates.gridSize = d.gridSize;
  if (d.gridVisible !== undefined) updates.gridVisible = d.gridVisible;
  if (d.width !== undefined) updates.width = d.width;
  if (d.height !== undefined) updates.height = d.height;
  if (d.drawings !== undefined) updates.drawings = d.drawings;
  if (d.annotations !== undefined) updates.annotations = d.annotations;
  if (d.fog !== undefined) updates.fog = d.fog;
  if (d.fogEnabled !== undefined) updates.fogEnabled = d.fogEnabled;
  if (d.isActive === true) {
    await db
      .update(gameMapsTable)
      .set({ isActive: false })
      .where(eq(gameMapsTable.sessionId, session.id));
    updates.isActive = true;
  } else if (d.isActive === false) {
    updates.isActive = false;
  }
  const [updated] = await db
    .update(gameMapsTable)
    .set(updates)
    .where(eq(gameMapsTable.id, map.id))
    .returning();
  const tokens = await tokensForMap(map.id);
  emitMapUpdate(session.id, map.id);
  res.json(toApiMap(updated, tokens));
});

router.delete("/maps/:mapId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteMapParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const map = await loadMap(params.data.mapId);
  if (!map) {
    res.status(404).json({ error: "Map not found" });
    return;
  }
  const session = await loadSession(map.sessionId);
  if (!session || session.dmUserId !== userId) {
    res.status(403).json({ error: "Only the DM can delete maps" });
    return;
  }
  await db.delete(mapTokensTable).where(eq(mapTokensTable.mapId, map.id));
  await db.delete(gameMapsTable).where(eq(gameMapsTable.id, map.id));
  emitMapUpdate(session.id, map.id);
  res.sendStatus(204);
});

router.post("/maps/:mapId/tokens", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = AddMapTokenParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = AddMapTokenBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const map = await loadMap(params.data.mapId);
  if (!map) {
    res.status(404).json({ error: "Map not found" });
    return;
  }
  const session = await loadSession(map.sessionId);
  if (!session || session.dmUserId !== userId) {
    res.status(403).json({ error: "Only the DM can add tokens" });
    return;
  }
  let characterId = parsed.data.characterId ?? null;
  if (characterId) {
    const [character] = await db
      .select()
      .from(charactersTable)
      .where(eq(charactersTable.id, characterId));
    if (!character || character.sessionId !== session.id) {
      characterId = null;
    }
  }
  const [token] = await db
    .insert(mapTokensTable)
    .values({
      mapId: map.id,
      sessionId: session.id,
      characterId,
      name: parsed.data.name,
      imageUrl: parsed.data.imageUrl ?? null,
      color: parsed.data.color ?? "#b91c1c",
      x: parsed.data.x ?? 0,
      y: parsed.data.y ?? 0,
      size: parsed.data.size ?? 1,
      currentHp: parsed.data.currentHp ?? null,
      maxHp: parsed.data.maxHp ?? null,
      conditions: parsed.data.conditions ?? [],
      hiddenFromPlayers: parsed.data.hiddenFromPlayers ?? false,
    })
    .returning();
  emitMapUpdate(session.id, map.id);
  res.status(201).json(toApiToken(token));
});

router.patch("/tokens/:tokenId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateMapTokenParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateMapTokenBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [token] = await db
    .select()
    .from(mapTokensTable)
    .where(eq(mapTokensTable.id, params.data.tokenId));
  if (!token) {
    res.status(404).json({ error: "Token not found" });
    return;
  }
  const session = await loadSession(token.sessionId);
  if (!session) {
    res.status(404).json({ error: "Token not found" });
    return;
  }
  const isDm = session.dmUserId === userId;
  if (!isDm && !(await isSessionMember(session.id, userId))) {
    res.status(404).json({ error: "Token not found" });
    return;
  }
  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  // Players may only move tokens; all other edits are DM-only.
  if (d.x !== undefined) updates.x = d.x;
  if (d.y !== undefined) updates.y = d.y;
  if (isDm) {
    if (d.name !== undefined) updates.name = d.name;
    if (d.imageUrl !== undefined) updates.imageUrl = d.imageUrl;
    if (d.color !== undefined) updates.color = d.color;
    if (d.size !== undefined) updates.size = d.size;
    if (d.currentHp !== undefined) updates.currentHp = d.currentHp;
    if (d.maxHp !== undefined) updates.maxHp = d.maxHp;
    if (d.conditions !== undefined) updates.conditions = d.conditions;
    if (d.hiddenFromPlayers !== undefined)
      updates.hiddenFromPlayers = d.hiddenFromPlayers;
  }
  const [updated] = await db
    .update(mapTokensTable)
    .set(updates)
    .where(eq(mapTokensTable.id, token.id))
    .returning();
  emitMapUpdate(session.id, token.mapId);
  res.json(toApiToken(updated));
});

/** Strip a trailing " N" so "Goblin 2" duplicates back to the "Goblin" family. */
function tokenNameRoot(name: string): string {
  return name.replace(/\s+\d+$/, "").trim() || name;
}

/** Pick the next free "<root> N" name given existing names on the map. */
function nextDuplicateName(baseName: string, existingNames: string[]): string {
  const root = tokenNameRoot(baseName);
  const escaped = root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const numberPattern = new RegExp(`^${escaped}\\s+(\\d+)$`);
  let max = 1;
  for (const n of existingNames) {
    if (n === root) {
      max = Math.max(max, 1);
      continue;
    }
    const m = n.match(numberPattern);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `${root} ${max + 1}`;
}

router.post("/tokens/:tokenId/duplicate", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DuplicateMapTokenParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [token] = await db
    .select()
    .from(mapTokensTable)
    .where(eq(mapTokensTable.id, params.data.tokenId));
  if (!token) {
    res.status(404).json({ error: "Token not found" });
    return;
  }
  const session = await loadSession(token.sessionId);
  if (!session || session.dmUserId !== userId) {
    res.status(403).json({ error: "Only the DM can duplicate tokens" });
    return;
  }
  const existing = await tokensForMap(token.mapId);
  const name = nextDuplicateName(
    token.name,
    existing.map((t) => t.name),
  );
  const offset = 32;
  const [copy] = await db
    .insert(mapTokensTable)
    .values({
      mapId: token.mapId,
      sessionId: token.sessionId,
      characterId: null,
      name,
      imageUrl: token.imageUrl,
      color: token.color,
      x: token.x + offset,
      y: token.y + offset,
      size: token.size,
      currentHp: token.currentHp,
      maxHp: token.maxHp,
      conditions: token.conditions ?? [],
      hiddenFromPlayers: token.hiddenFromPlayers,
    })
    .returning();
  emitMapUpdate(token.sessionId, token.mapId);
  res.status(201).json(toApiToken(copy));
});

router.delete("/tokens/:tokenId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteMapTokenParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [token] = await db
    .select()
    .from(mapTokensTable)
    .where(eq(mapTokensTable.id, params.data.tokenId));
  if (!token) {
    res.status(404).json({ error: "Token not found" });
    return;
  }
  const session = await loadSession(token.sessionId);
  if (!session || session.dmUserId !== userId) {
    res.status(403).json({ error: "Only the DM can delete tokens" });
    return;
  }
  await db.delete(mapTokensTable).where(eq(mapTokensTable.id, token.id));
  emitMapUpdate(session.id, token.mapId);
  res.sendStatus(204);
});

export default router;
