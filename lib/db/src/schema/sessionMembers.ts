import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";
import { usersTable } from "./users";
import { charactersTable } from "./characters";

export const sessionMembersTable = pgTable("session_members", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessionsTable.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("player"),
  characterId: text("character_id").references(() => charactersTable.id, {
    onDelete: "set null",
  }),
  joinedAt: timestamp("joined_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type SessionMember = typeof sessionMembersTable.$inferSelect;
export type InsertSessionMember = typeof sessionMembersTable.$inferInsert;
