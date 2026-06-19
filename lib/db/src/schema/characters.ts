import { sql } from "drizzle-orm";
import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { sessionsTable } from "./sessions";

export const charactersTable = pgTable("characters", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  sessionId: text("session_id").references(() => sessionsTable.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  race: text("race").notNull(),
  subrace: text("subrace"),
  className: text("class_name").notNull(),
  subclass: text("subclass"),
  background: text("background").notNull(),
  alignment: text("alignment"),
  gender: text("gender"),
  abilityScoreMethod: text("ability_score_method"),
  level: integer("level").notNull().default(1),
  strength: integer("strength").notNull().default(10),
  dexterity: integer("dexterity").notNull().default(10),
  constitution: integer("constitution").notNull().default(10),
  intelligence: integer("intelligence").notNull().default(10),
  wisdom: integer("wisdom").notNull().default(10),
  charisma: integer("charisma").notNull().default(10),
  maxHp: integer("max_hp").notNull().default(0),
  currentHp: integer("current_hp").notNull().default(0),
  tempHp: integer("temp_hp").notNull().default(0),
  speed: integer("speed").notNull().default(30),
  skillProficiencies: text("skill_proficiencies")
    .array()
    .notNull()
    .default(sql`'{}'`),
  savingThrowProficiencies: text("saving_throw_proficiencies")
    .array()
    .notNull()
    .default(sql`'{}'`),
  feats: text("feats")
    .array()
    .notNull()
    .default(sql`'{}'`),
  cantrips: text("cantrips")
    .array()
    .notNull()
    .default(sql`'{}'`),
  spells: text("spells")
    .array()
    .notNull()
    .default(sql`'{}'`),
  backstory: text("backstory"),
  portraitUrl: text("portrait_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type CharacterRow = typeof charactersTable.$inferSelect;
export type InsertCharacter = typeof charactersTable.$inferInsert;
