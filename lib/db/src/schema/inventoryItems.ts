import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  boolean,
  real,
  timestamp,
} from "drizzle-orm/pg-core";
import { charactersTable } from "./characters";

export const inventoryItemsTable = pgTable("inventory_items", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  characterId: text("character_id")
    .notNull()
    .references(() => charactersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  itemType: text("item_type").notNull(),
  quantity: integer("quantity").notNull().default(1),
  equipped: boolean("equipped").notNull().default(false),
  description: text("description"),
  weight: real("weight"),
  armorClass: integer("armor_class"),
  armorClassBonus: integer("armor_class_bonus"),
  maxDexBonus: integer("max_dex_bonus"),
  damage: text("damage"),
  damageType: text("damage_type"),
  properties: text("properties")
    .array()
    .notNull()
    .default(sql`'{}'`),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InventoryItemRow = typeof inventoryItemsTable.$inferSelect;
export type InsertInventoryItem = typeof inventoryItemsTable.$inferInsert;
