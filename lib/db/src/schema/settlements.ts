import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";
import { usersTable } from "./users";

export type SettlementStatistics = {
  population: string;
  government: string;
  economy: string;
  defenses: string;
  demographics: string;
  notableFeature: string;
  dangers: string;
};

export type SettlementNpc = {
  name: string;
  race: string;
  role: string;
  description: string;
};

export type SettlementLocation = {
  name: string;
  type: string;
  description: string;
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
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type SettlementRow = typeof settlementsTable.$inferSelect;
export type InsertSettlement = typeof settlementsTable.$inferInsert;
