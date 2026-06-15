import { sql } from "drizzle-orm";
import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";
import { usersTable } from "./users";

export const adventureHooksTable = pgTable("adventure_hooks", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id").references(() => sessionsTable.id, {
    onDelete: "cascade",
  }),
  ownerUserId: text("owner_user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  title: text("title").notNull(),
  premise: text("premise").notNull(),
  keyNpcs: text("key_npcs")
    .array()
    .notNull()
    .default(sql`'{}'`),
  consequence: text("consequence").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type AdventureHookRow = typeof adventureHooksTable.$inferSelect;
export type InsertAdventureHook = typeof adventureHooksTable.$inferInsert;
