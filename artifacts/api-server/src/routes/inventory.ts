import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, inventoryItemsTable, charactersTable } from "@workspace/db";
import {
  UpdateInventoryItemParams,
  UpdateInventoryItemBody,
  UpdateInventoryItemResponse,
  DeleteInventoryItemParams,
} from "@workspace/api-zod";
import { currentUserId } from "../lib/auth";
import { toApiInventoryItem } from "../lib/dnd/mappers";

const router: IRouter = Router();

async function ownsItem(itemId: string, userId: string) {
  const [item] = await db
    .select()
    .from(inventoryItemsTable)
    .where(eq(inventoryItemsTable.id, itemId));
  if (!item) return { item: null, owned: false };
  const [character] = await db
    .select()
    .from(charactersTable)
    .where(eq(charactersTable.id, item.characterId));
  return { item, owned: !!character && character.userId === userId };
}

router.patch("/inventory/:itemId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateInventoryItemParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateInventoryItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { item, owned } = await ownsItem(params.data.itemId, userId);
  if (!item || !owned) {
    res.status(404).json({ error: "Item not found" });
    return;
  }
  const updates: Record<string, unknown> = {};
  if (parsed.data.quantity !== undefined)
    updates.quantity = parsed.data.quantity;
  if (parsed.data.equipped !== undefined)
    updates.equipped = parsed.data.equipped;

  const [updated] = await db
    .update(inventoryItemsTable)
    .set(updates)
    .where(eq(inventoryItemsTable.id, item.id))
    .returning();
  res.json(UpdateInventoryItemResponse.parse(toApiInventoryItem(updated)));
});

router.delete("/inventory/:itemId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteInventoryItemParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { item, owned } = await ownsItem(params.data.itemId, userId);
  if (!item || !owned) {
    res.status(404).json({ error: "Item not found" });
    return;
  }
  await db
    .delete(inventoryItemsTable)
    .where(eq(inventoryItemsTable.id, item.id));
  res.sendStatus(204);
});

export default router;
