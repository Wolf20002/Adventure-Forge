import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { sessionsTable } from "./sessions";
import { usersTable } from "./users";

export type DrawingShape = {
  id: string;
  tool: "pen" | "line" | "rect" | "circle" | "text";
  points: number[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number;
  text?: string;
  fontSize?: number;
  color: string;
  strokeWidth: number;
  filled?: boolean;
};

export type FogReveal = {
  x: number;
  y: number;
  radius: number;
};

export type FogData = {
  reveals: FogReveal[];
};

export type LootItem = {
  name: string;
  quantity: number;
  value: string;
};

export type LootCache = {
  id: string;
  label: string;
  x: number;
  y: number;
  items: LootItem[];
};

export const gameMapsTable = pgTable("game_maps", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sessionId: text("session_id").references(() => sessionsTable.id, {
    onDelete: "cascade",
  }),
  ownerUserId: text("owner_user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  // Set when this map was generated for a settlement. Such maps live only under
  // their settlement and are hidden from the standalone Map Library list.
  settlementId: text("settlement_id"),
  name: text("name").notNull(),
  backgroundUrl: text("background_url"),
  gridType: text("grid_type").notNull().default("square"),
  gridSize: integer("grid_size").notNull().default(64),
  gridVisible: boolean("grid_visible").notNull().default(true),
  width: integer("width").notNull().default(1600),
  height: integer("height").notNull().default(1000),
  drawings: jsonb("drawings")
    .$type<DrawingShape[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  annotations: jsonb("annotations")
    .$type<DrawingShape[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  fog: jsonb("fog")
    .$type<FogData>()
    .notNull()
    .default(sql`'{"reveals":[]}'::jsonb`),
  fogEnabled: boolean("fog_enabled").notNull().default(false),
  lootCaches: jsonb("loot_caches")
    .$type<LootCache[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type GameMapRow = typeof gameMapsTable.$inferSelect;
export type InsertGameMap = typeof gameMapsTable.$inferInsert;
