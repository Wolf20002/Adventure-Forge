import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";
import { usersTable } from "./users";
import { gameMapsTable } from "./gameMaps";
import type { NpcAbilityScores, NpcWare, NpcService } from "./npcs";

export type SettlementStatistics = {
  population: string;
  government: string;
  economy: string;
  defenses: string;
  demographics: string;
  notableFeature: string;
  dangers: string;
};

export type SettlementNpcDetails = {
  challengeRating: string;
  abilityScores: NpcAbilityScores;
  inventory: string[];
  personality: string;
  background: string;
  wares: NpcWare[];
  services: NpcService[];
};

export type SettlementNpc = {
  name: string;
  race: string;
  role: string;
  description: string;
  portraitUrl?: string | null;
  /** Full generated stat block, persisted on first expand so re-viewing never regenerates. */
  details?: SettlementNpcDetails | null;
};

export type SettlementLocationDetails = {
  atmosphere: string;
  whoIsHere: string;
  pointsOfInterest: string[];
  secrets: string[];
};

export type SettlementLocation = {
  name: string;
  type: string;
  description: string;
  /** Full generated detail write-up, persisted on first expand so re-viewing never regenerates. */
  details?: SettlementLocationDetails | null;
};

export const settlementsTable = pgTable("settlements", {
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
  size: text("size").notNull(),
  statistics: jsonb("statistics").$type<SettlementStatistics>().notNull(),
  npcs: jsonb("npcs").$type<SettlementNpc[]>().notNull().default([]),
  locations: jsonb("locations")
    .$type<SettlementLocation[]>()
    .notNull()
    .default([]),
  hooks: jsonb("hooks").$type<string[]>().notNull().default([]),
  mapId: text("map_id").references(() => gameMapsTable.id, {
    onDelete: "set null",
  }),
  mapPreviewUrl: text("map_preview_url"),
  townImageUrl: text("town_image_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type SettlementRow = typeof settlementsTable.$inferSelect;
export type InsertSettlement = typeof settlementsTable.$inferInsert;
