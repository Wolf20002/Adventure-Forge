import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export type PuzzleSkillCheck = {
  skill: string;
  dc: number;
  purpose: string;
};

export const puzzlesTable = pgTable("puzzles", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  puzzleType: text("puzzle_type").notNull(),
  difficulty: text("difficulty").notNull(),
  theme: text("theme").notNull(),
  setup: text("setup").notNull(),
  solution: text("solution").notNull(),
  hints: jsonb("hints").$type<string[]>().notNull().default([]),
  skillChecks: jsonb("skill_checks")
    .$type<PuzzleSkillCheck[]>()
    .notNull()
    .default([]),
  successOutcome: text("success_outcome").notNull(),
  failureConsequence: text("failure_consequence").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type PuzzleRow = typeof puzzlesTable.$inferSelect;
export type InsertPuzzle = typeof puzzlesTable.$inferInsert;
