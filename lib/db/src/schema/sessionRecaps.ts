import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";

export type RecapContent = {
  events: string[];
  decisions: string[];
  npcs: string[];
  loot: string[];
  cliffhangers: string[];
};

export const sessionRecapsTable = pgTable("session_recaps", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessionsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  content: jsonb("content").$type<RecapContent>().notNull(),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type SessionRecapRow = typeof sessionRecapsTable.$inferSelect;
export type InsertSessionRecap = typeof sessionRecapsTable.$inferInsert;
