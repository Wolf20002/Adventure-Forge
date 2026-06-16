import {
  pgTable,
  text,
  integer,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export type RandomTableEntry = {
  roll: string;
  result: string;
};

export const randomTablesTable = pgTable("random_tables", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  tableType: text("table_type").notNull(),
  region: text("region").notNull(),
  dieSize: integer("die_size").notNull().default(20),
  entries: jsonb("entries").$type<RandomTableEntry[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type RandomTableRow = typeof randomTablesTable.$inferSelect;
export type InsertRandomTable = typeof randomTablesTable.$inferInsert;
