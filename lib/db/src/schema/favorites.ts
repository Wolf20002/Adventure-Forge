import { pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const FAVORITE_TYPES = [
  "npc",
  "encounter",
  "hook",
  "settlement",
  "map",
  "treasure",
  "trap",
  "table",
  "quest",
  "puzzle",
  "compendium",
] as const;

export type FavoriteType = (typeof FAVORITE_TYPES)[number];

export const favoritesTable = pgTable(
  "favorites",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    entityType: text("entity_type").$type<FavoriteType>().notNull(),
    entityId: text("entity_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    uniq: uniqueIndex("favorites_user_type_entity_uq").on(
      t.userId,
      t.entityType,
      t.entityId,
    ),
  }),
);

export type FavoriteRow = typeof favoritesTable.$inferSelect;
export type InsertFavorite = typeof favoritesTable.$inferInsert;
