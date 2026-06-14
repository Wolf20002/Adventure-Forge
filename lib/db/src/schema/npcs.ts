import { pgTable, text, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";

export type NpcAbilityScores = {
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
};

export const npcsTable = pgTable("npcs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessionsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  race: text("race").notNull(),
  role: text("role").notNull(),
  challengeRating: text("challenge_rating").notNull().default("0"),
  abilityScores: jsonb("ability_scores").$type<NpcAbilityScores>().notNull(),
  inventory: jsonb("inventory").$type<string[]>().notNull().default([]),
  personality: text("personality").notNull(),
  background: text("background").notNull(),
  source: text("source").notNull().default("manual"),
  locationKeyword: text("location_keyword"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type NpcRow = typeof npcsTable.$inferSelect;
export type InsertNpc = typeof npcsTable.$inferInsert;
