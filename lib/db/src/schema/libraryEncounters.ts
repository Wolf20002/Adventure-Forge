import {
  pgTable,
  text,
  integer,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export type EncounterMonster = {
  name: string;
  challengeRating: string;
  count: number;
  artUrl?: string;
};

export type EncounterLootItem = {
  name: string;
  quantity: number;
  value: string;
};

export type EncounterLoot = {
  coins: string;
  items: EncounterLootItem[];
  magicItem: string | null;
};

const EMPTY_LOOT: EncounterLoot = { coins: "", items: [], magicItem: null };

export const libraryEncountersTable = pgTable("library_encounters", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  monsters: jsonb("monsters").$type<EncounterMonster[]>().notNull().default([]),
  tactics: text("tactics").notNull(),
  flavor: text("flavor").notNull(),
  xpReward: integer("xp_reward").notNull().default(0),
  loot: jsonb("loot").$type<EncounterLoot>().notNull().default(EMPTY_LOOT),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type LibraryEncounterRow = typeof libraryEncountersTable.$inferSelect;
export type InsertLibraryEncounter =
  typeof libraryEncountersTable.$inferInsert;
