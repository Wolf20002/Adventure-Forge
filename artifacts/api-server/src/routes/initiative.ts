import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, initiativeEntriesTable, sessionsTable } from "@workspace/db";
import {
  UpdateInitiativeEntryParams,
  UpdateInitiativeEntryBody,
  UpdateInitiativeEntryResponse,
  DeleteInitiativeEntryParams,
} from "@workspace/api-zod";
import { currentUserId } from "../lib/auth";
import { toApiInitiative } from "../lib/dnd/mappers";
import { broadcastInitiative } from "./sessions";

const router: IRouter = Router();

async function loadEntryForDm(entryId: string, userId: string) {
  const [entry] = await db
    .select()
    .from(initiativeEntriesTable)
    .where(eq(initiativeEntriesTable.id, entryId));
  if (!entry) return { entry: null, allowed: false };
  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, entry.sessionId));
  return { entry, allowed: !!session && session.dmUserId === userId };
}

router.patch("/initiative/:entryId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = UpdateInitiativeEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateInitiativeEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { entry, allowed } = await loadEntryForDm(params.data.entryId, userId);
  if (!entry) {
    res.status(404).json({ error: "Initiative entry not found" });
    return;
  }
  if (!allowed) {
    res.status(403).json({ error: "Only the DM can manage initiative" });
    return;
  }
  const d = parsed.data;
  const updates: Record<string, unknown> = {};
  if (d.name !== undefined) updates.name = d.name;
  if (d.initiative !== undefined) updates.initiative = d.initiative;
  if (d.currentHp !== undefined) updates.currentHp = d.currentHp;
  if (d.maxHp !== undefined) updates.maxHp = d.maxHp;
  if (d.armorClass !== undefined) updates.armorClass = d.armorClass;
  if (d.isActive !== undefined) updates.isActive = d.isActive;
  if (d.conditions !== undefined) updates.conditions = d.conditions;

  const [updated] = await db
    .update(initiativeEntriesTable)
    .set(updates)
    .where(eq(initiativeEntriesTable.id, entry.id))
    .returning();
  await broadcastInitiative(entry.sessionId);
  res.json(UpdateInitiativeEntryResponse.parse(toApiInitiative(updated)));
});

router.delete("/initiative/:entryId", async (req, res): Promise<void> => {
  const userId = currentUserId(req);
  const params = DeleteInitiativeEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { entry, allowed } = await loadEntryForDm(params.data.entryId, userId);
  if (!entry) {
    res.status(404).json({ error: "Initiative entry not found" });
    return;
  }
  if (!allowed) {
    res.status(403).json({ error: "Only the DM can manage initiative" });
    return;
  }
  await db
    .delete(initiativeEntriesTable)
    .where(eq(initiativeEntriesTable.id, entry.id));
  await broadcastInitiative(entry.sessionId);
  res.sendStatus(204);
});

export default router;
