import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";
import { charactersTable } from "./characters";

export const initiativeEntriesTable = pgTable("initiative_entries", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id")
    .notNull()
    .references(() => sessionsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  initiative: integer("initiative").notNull(),
  characterId: text("character_id").references(() => charactersTable.id, {
    onDelete: "set null",
  }),
  currentHp: integer("current_hp"),
  maxHp: integer("max_hp"),
  armorClass: integer("armor_class"),
  isActive: boolean("is_active").notNull().default(false),
  isEnemy: boolean("is_enemy").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  conditions: text("conditions")
    .array()
    .notNull()
    .default(sql`'{}'`),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type InitiativeEntryRow = typeof initiativeEntriesTable.$inferSelect;
export type InsertInitiativeEntry = typeof initiativeEntriesTable.$inferInsert;
