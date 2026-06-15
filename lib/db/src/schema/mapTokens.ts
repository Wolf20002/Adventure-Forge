import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { gameMapsTable } from "./gameMaps";
import { sessionsTable } from "./sessions";
import { charactersTable } from "./characters";
import { usersTable } from "./users";

export const mapTokensTable = pgTable("map_tokens", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  mapId: text("map_id")
    .notNull()
    .references(() => gameMapsTable.id, { onDelete: "cascade" }),
  sessionId: text("session_id").references(() => sessionsTable.id, {
    onDelete: "cascade",
  }),
  ownerUserId: text("owner_user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  characterId: text("character_id").references(() => charactersTable.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  imageUrl: text("image_url"),
  color: text("color").notNull().default("#b91c1c"),
  x: integer("x").notNull().default(0),
  y: integer("y").notNull().default(0),
  size: integer("size").notNull().default(1),
  currentHp: integer("current_hp"),
  maxHp: integer("max_hp"),
  conditions: text("conditions")
    .array()
    .notNull()
    .default(sql`'{}'`),
  hiddenFromPlayers: boolean("hidden_from_players").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type MapTokenRow = typeof mapTokensTable.$inferSelect;
export type InsertMapToken = typeof mapTokensTable.$inferInsert;
