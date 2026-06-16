import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export type QuestStage = {
  title: string;
  objective: string;
  beats: string[];
};

export const questsTable = pgTable("quests", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  hook: text("hook").notNull(),
  antagonist: text("antagonist").notNull(),
  stages: jsonb("stages").$type<QuestStage[]>().notNull().default([]),
  rewards: jsonb("rewards").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type QuestRow = typeof questsTable.$inferSelect;
export type InsertQuest = typeof questsTable.$inferInsert;
