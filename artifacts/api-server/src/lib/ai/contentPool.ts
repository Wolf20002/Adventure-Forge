import { inArray, asc } from "drizzle-orm";
import { db, compendiumEntriesTable } from "@workspace/db";
import { getOfficialEntries } from "../dnd/srd";
import type { ContentPool } from "./gm";

/**
 * Builds the race/class name pool fed into NPC and settlement generation when
 * the caller opts into homebrew: the bundled Official content (SRD baseline +
 * AI-authored originals) plus the shared global homebrew pool. Names are
 * de-duplicated case-insensitively, keeping the first-seen display form.
 *
 * Only invoked when `includeHomebrew` is true; the off path never calls this,
 * so default generation output is unchanged.
 */
export async function loadHomebrewContentPool(): Promise<ContentPool> {
  const races = new Map<string, string>();
  const classes = new Map<string, string>();
  for (const e of getOfficialEntries("races")) {
    races.set(e.name.trim().toLowerCase(), e.name);
  }
  for (const e of getOfficialEntries("classes")) {
    classes.set(e.name.trim().toLowerCase(), e.name);
  }
  const rows = await db
    .select({
      name: compendiumEntriesTable.name,
      category: compendiumEntriesTable.category,
    })
    .from(compendiumEntriesTable)
    .where(inArray(compendiumEntriesTable.category, ["races", "classes"]))
    .orderBy(asc(compendiumEntriesTable.createdAt));
  for (const r of rows) {
    const key = r.name.trim().toLowerCase();
    if (r.category === "races" && !races.has(key)) races.set(key, r.name);
    else if (r.category === "classes" && !classes.has(key))
      classes.set(key, r.name);
  }
  return { races: [...races.values()], classes: [...classes.values()] };
}
