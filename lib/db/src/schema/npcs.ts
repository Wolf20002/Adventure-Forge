import { pgTable, text, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";
import { usersTable } from "./users";

export type NpcAbilityScores = {
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
};

export type NpcWare = {
  item: string;
  price: string;
};

export type NpcService = {
  service: string;
  cost: string;
};

export const NPC_DISPOSITIONS = ["ally", "enemy", "neutral"] as const;
export type NpcDisposition = (typeof NPC_DISPOSITIONS)[number];

export const npcsTable = pgTable("npcs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id").references(() => sessionsTable.id, {
    onDelete: "cascade",
  }),
  ownerUserId: text("owner_user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),
  race: text("race").notNull(),
  role: text("role").notNull(),
  challengeRating: text("challenge_rating").notNull().default("0"),
  abilityScores: jsonb("ability_scores").$type<NpcAbilityScores>().notNull(),
  inventory: jsonb("inventory").$type<string[]>().notNull().default([]),
  personality: text("personality").notNull(),
  background: text("background").notNull(),
  wares: jsonb("wares").$type<NpcWare[]>().notNull().default([]),
  services: jsonb("services").$type<NpcService[]>().notNull().default([]),
  disposition: text("disposition")
    .$type<NpcDisposition>()
    .notNull()
    .default("neutral"),
  source: text("source").notNull().default("manual"),
  locationKeyword: text("location_keyword"),
  portraitUrl: text("portrait_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type NpcRow = typeof npcsTable.$inferSelect;
export type InsertNpc = typeof npcsTable.$inferInsert;
