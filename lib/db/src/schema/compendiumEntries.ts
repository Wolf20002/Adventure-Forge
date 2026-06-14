import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { sessionsTable } from "./sessions";

export const compendiumEntriesTable = pgTable("compendium_entries", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  sessionId: text("session_id").references(() => sessionsTable.id, {
    onDelete: "cascade",
  }),
  category: text("category").notNull(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  data: jsonb("data")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type CompendiumEntryRow = typeof compendiumEntriesTable.$inferSelect;
export type InsertCompendiumEntry = typeof compendiumEntriesTable.$inferInsert;
