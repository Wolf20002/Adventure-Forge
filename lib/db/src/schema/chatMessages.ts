import { pgTable, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";
import { usersTable } from "./users";

export type StoredDieRoll = {
  sides: number;
  value: number;
};

export type StoredRollResult = {
  notation: string;
  label: string | null;
  total: number;
  modifier: number;
  dice: StoredDieRoll[];
};

export const chatMessagesTable = pgTable("chat_messages", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessionsTable.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  content: text("content").notNull(),
  kind: text("kind").notNull().default("text"),
  roll: jsonb("roll").$type<StoredRollResult>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type ChatMessage = typeof chatMessagesTable.$inferSelect;
export type InsertChatMessage = typeof chatMessagesTable.$inferInsert;
