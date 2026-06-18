import { Router, type IRouter, type Request, type Response } from "express";
import { Readable } from "stream";
import { eq } from "drizzle-orm";
import {
  db,
  gameMapsTable,
  mapTokensTable,
  charactersTable,
} from "@workspace/db";
import {
  RequestUploadUrlBody,
  RequestUploadUrlResponse,
} from "@workspace/api-zod";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";
import { currentUserId } from "../lib/auth";
import { isSessionMember } from "../lib/dnd/sessionService";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

function authUserId(req: Request): string | null {
  try {
    return currentUserId(req);
  } catch {
    return null;
  }
}

/**
 * Determine whether `userId` may read the object stored at `objectPath`.
 *
 * Private objects are scoped to the session they belong to: if the object is
 * attached to a map background, token, or character portrait, only members of
 * the owning session (or the resource's owner) may read it. Maps owned by the
 * requester are always readable even when not attached to a session (e.g.
 * personal library/settlement maps), as is token art on maps they own. Objects
 * that are not yet attached to any resource (freshly uploaded, awaiting a save)
 * are readable by any authenticated user, since their paths are unguessable
 * UUIDs.
 */
async function canReadObject(
  userId: string,
  objectPath: string,
): Promise<boolean> {
  const [map] = await db
    .select({
      sessionId: gameMapsTable.sessionId,
      ownerUserId: gameMapsTable.ownerUserId,
    })
    .from(gameMapsTable)
    .where(eq(gameMapsTable.backgroundUrl, objectPath));
  if (map) {
    if (map.ownerUserId === userId) return true;
    return isSessionMember(map.sessionId, userId);
  }

  const [token] = await db
    .select({
      sessionId: mapTokensTable.sessionId,
      mapOwnerUserId: gameMapsTable.ownerUserId,
    })
    .from(mapTokensTable)
    .leftJoin(gameMapsTable, eq(mapTokensTable.mapId, gameMapsTable.id))
    .where(eq(mapTokensTable.imageUrl, objectPath));
  if (token) {
    if (token.mapOwnerUserId === userId) return true;
    return isSessionMember(token.sessionId, userId);
  }

  const [character] = await db
    .select({
      userId: charactersTable.userId,
      sessionId: charactersTable.sessionId,
    })
    .from(charactersTable)
    .where(eq(charactersTable.portraitUrl, objectPath));
  if (character) {
    if (character.userId === userId) return true;
    return character.sessionId
      ? isSessionMember(character.sessionId, userId)
      : false;
  }

  // Not attached to any resource yet — allow any authenticated user.
  return true;
}

/**
 * POST /storage/uploads/request-url
 *
 * Request a presigned URL for file upload.
 * The client sends JSON metadata (name, size, contentType) — NOT the file.
 * Then uploads the file directly to the returned presigned URL.
 */
router.post("/storage/uploads/request-url", async (req: Request, res: Response) => {
  if (!authUserId(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const parsed = RequestUploadUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    const { name, size, contentType } = parsed.data;

    const uploadURL = await objectStorageService.getObjectEntityUploadURL();
    const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

    res.json(
      RequestUploadUrlResponse.parse({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType },
      }),
    );
  } catch (error) {
    req.log.error({ err: error }, "Error generating upload URL");
    res.status(500).json({ error: "Failed to generate upload URL" });
  }
});

/**
 * GET /storage/public-objects/*
 *
 * Serve public assets from PUBLIC_OBJECT_SEARCH_PATHS.
 * These are unconditionally public — no authentication or ACL checks.
 * IMPORTANT: Always provide this endpoint when object storage is set up.
 */
router.get("/storage/public-objects/*filePath", async (req: Request, res: Response) => {
  try {
    const raw = req.params.filePath;
    const filePath = Array.isArray(raw) ? raw.join("/") : raw;
    const file = await objectStorageService.searchPublicObject(filePath);
    if (!file) {
      res.status(404).json({ error: "File not found" });
      return;
    }

    const response = await objectStorageService.downloadObject(file);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    req.log.error({ err: error }, "Error serving public object");
    res.status(500).json({ error: "Failed to serve public object" });
  }
});

/**
 * GET /storage/objects/*
 *
 * Serve object entities from PRIVATE_OBJECT_DIR.
 * These are served from a separate path from /public-objects and can optionally
 * be protected with authentication or ACL checks based on the use case.
 */
router.get("/storage/objects/*path", async (req: Request, res: Response) => {
  try {
    const userId = authUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    const raw = req.params.path;
    const wildcardPath = Array.isArray(raw) ? raw.join("/") : raw;
    const objectPath = `/objects/${wildcardPath}`;

    if (!(await canReadObject(userId, objectPath))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
    const response = await objectStorageService.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      req.log.warn({ err: error }, "Object not found");
      res.status(404).json({ error: "Object not found" });
      return;
    }
    req.log.error({ err: error }, "Error serving object");
    res.status(500).json({ error: "Failed to serve object" });
  }
});

export default router;
