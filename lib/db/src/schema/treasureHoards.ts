import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export type TreasureCoins = {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
};

export type TreasureValuable = {
  name: string;
  value: string;
  quantity: number;
};

export type TreasureMagicItem = {
  name: string;
  rarity: string;
  description: string;
};

const EMPTY_COINS: TreasureCoins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

export const treasureHoardsTable = pgTable("treasure_hoards", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  tier: text("tier").notNull(),
  coins: jsonb("coins").$type<TreasureCoins>().notNull().default(EMPTY_COINS),
  gems: jsonb("gems").$type<TreasureValuable[]>().notNull().default([]),
  artObjects: jsonb("art_objects")
    .$type<TreasureValuable[]>()
    .notNull()
    .default([]),
  magicItems: jsonb("magic_items")
    .$type<TreasureMagicItem[]>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type TreasureHoardRow = typeof treasureHoardsTable.$inferSelect;
export type InsertTreasureHoard = typeof treasureHoardsTable.$inferInsert;
