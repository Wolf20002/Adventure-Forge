import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const monsterLibraryTable = pgTable("monster_library", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  imageUrl: text("image_url"),
  color: text("color").notNull().default("#b91c1c"),
  size: integer("size").notNull().default(1),
  maxHp: integer("max_hp"),
  description: text("description"),
  source: text("source").notNull().default("ai"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type MonsterLibraryRow = typeof monsterLibraryTable.$inferSelect;
export type InsertMonsterLibrary = typeof monsterLibraryTable.$inferInsert;
