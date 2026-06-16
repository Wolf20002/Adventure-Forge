import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const trapsTable = pgTable("traps", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  severity: text("severity").notNull(),
  trigger: text("trigger").notNull(),
  effect: text("effect").notNull(),
  saveDcOrAttack: text("save_dc_or_attack").notNull(),
  damage: text("damage").notNull(),
  detection: text("detection").notNull(),
  countermeasures: text("countermeasures").notNull(),
  scaling: text("scaling").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type TrapRow = typeof trapsTable.$inferSelect;
export type InsertTrap = typeof trapsTable.$inferInsert;
