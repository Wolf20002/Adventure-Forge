import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, monsterLibraryTable } from "@workspace/db";
import {
  ListMonstersResponse,
  ListMonstersResponseItem,
  CreateMonsterBody,
  UpdateMonsterParams,
  UpdateMonsterBody,
  UpdateMonsterResponse,
  DeleteMonsterParams,
  GenerateMonsterImageBody,
  GenerateMonsterImageResponse,
} from "@workspace/api-zod";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server";
import { currentUserId } from "../lib/auth";
import { toApiMonster } from "../lib/dnd/mappers";
import { ObjectStorageService } from "../lib/objectStorage";
import { AiError } from "../lib/ai";
import { buildMonsterPrompt } from "../lib/ai/gm";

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

// --- AI image generation (does not persist a library entry) ---------------

router.post(
  "/monster-library/generate-image",
  async (req, res): Promise<void> => {
    currentUserId(req);
    const parsed = GenerateMonsterImageBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    let buffer: Buffer;
    try {
      buffer = await generateImageBuffer(
        buildMonsterPrompt(parsed.data.description),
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
      req.log.error({ err }, "Failed to store generated monster image");
      res.status(502).json({
        error: "The image was generated but could not be saved.",
      });
      return;
    }

    res.json(GenerateMonsterImageResponse.parse({ imageUrl: objectPath }));
  },
);

// --- Library CRUD ---------------------------------------------------------

router.get("/monster-library", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const rows = await db
    .select()
    .from(monsterLibraryTable)
    .where(eq(monsterLibraryTable.ownerUserId, userId))
    .orderBy(desc(monsterLibraryTable.createdAt));
  res.json(ListMonstersResponse.parse(rows.map(toApiMonster)));
});

router.post("/monster-library", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const parsed = CreateMonsterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const d = parsed.data;
  const [row] = await db
    .insert(monsterLibraryTable)
    .values({
      ownerUserId: userId,
      name: d.name,
      imageUrl: d.imageUrl ?? null,
      color: d.color ?? "#b91c1c",
      size: d.size ?? 1,
      maxHp: d.maxHp ?? null,
      description: d.description ?? null,
      source: d.source ?? "ai",
    })
    .returning();
  res.status(201).json(ListMonstersResponseItem.parse(toApiMonster(row)));
});

router.patch("/monster-library/:monsterId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateMonsterParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateMonsterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [monster] = await db
    .select()
    .from(monsterLibraryTable)
    .where(
      and(
        eq(monsterLibraryTable.id, params.data.monsterId),
        eq(monsterLibraryTable.ownerUserId, userId),
      ),
    );
  if (!monster) {
    res.status(404).json({ error: "Monster not found" });
    return;
  }
  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  if (d.name !== undefined) updates.name = d.name;
  if (d.imageUrl !== undefined) updates.imageUrl = d.imageUrl;
  if (d.color !== undefined) updates.color = d.color;
  if (d.size !== undefined) updates.size = d.size;
  if (d.maxHp !== undefined) updates.maxHp = d.maxHp;
  if (d.description !== undefined) updates.description = d.description;
  const [updated] = await db
    .update(monsterLibraryTable)
    .set(updates)
    .where(eq(monsterLibraryTable.id, monster.id))
    .returning();
  res.json(UpdateMonsterResponse.parse(toApiMonster(updated)));
});

router.delete(
  "/monster-library/:monsterId",
  async (req, res): Promise<void> => {
    const userId = currentUserId(req);
    const params = DeleteMonsterParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [monster] = await db
      .select()
      .from(monsterLibraryTable)
      .where(
        and(
          eq(monsterLibraryTable.id, params.data.monsterId),
          eq(monsterLibraryTable.ownerUserId, userId),
        ),
      );
    if (!monster) {
      res.status(404).json({ error: "Monster not found" });
      return;
    }
    await db
      .delete(monsterLibraryTable)
      .where(eq(monsterLibraryTable.id, monster.id));
    res.sendStatus(204);
  },
);

export default router;
