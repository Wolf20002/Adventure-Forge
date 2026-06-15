import { pgTable, text, integer, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export type ImportFile = {
  objectPath: string;
  name: string;
  contentType: string;
};

export type ImportJobStatus = "pending" | "processing" | "completed" | "failed";

export const importJobsTable = pgTable("import_jobs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  status: text("status").$type<ImportJobStatus>().notNull().default("pending"),
  files: jsonb("files").$type<ImportFile[]>().notNull().default([]),
  totalFiles: integer("total_files").notNull().default(0),
  processedFiles: integer("processed_files").notNull().default(0),
  currentFile: text("current_file"),
  totalUnits: integer("total_units").notNull().default(0),
  processedUnits: integer("processed_units").notNull().default(0),
  message: text("message").notNull().default(""),
  counts: jsonb("counts")
    .$type<Record<string, number>>()
    .notNull()
    .default({}),
  candidateCount: integer("candidate_count").notNull().default(0),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type ImportCandidateStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "committed";

export const importCandidatesTable = pgTable("import_candidates", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  jobId: text("job_id")
    .notNull()
    .references(() => importJobsTable.id, { onDelete: "cascade" }),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  name: text("name").notNull(),
  summary: text("summary").notNull().default(""),
  data: jsonb("data")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  isDuplicate: boolean("is_duplicate").notNull().default(false),
  duplicateOf: text("duplicate_of"),
  status: text("status")
    .$type<ImportCandidateStatus>()
    .notNull()
    .default("pending"),
  committedId: text("committed_id"),
  sourceFile: text("source_file"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type ImportJobRow = typeof importJobsTable.$inferSelect;
export type InsertImportJob = typeof importJobsTable.$inferInsert;
export type ImportCandidateRow = typeof importCandidatesTable.$inferSelect;
export type InsertImportCandidate = typeof importCandidatesTable.$inferInsert;
