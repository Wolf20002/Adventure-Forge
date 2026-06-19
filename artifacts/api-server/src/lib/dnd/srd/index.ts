import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * SRD 5.1 compendium data is shipped as static JSON (see NOTICE.md for
 * attribution). The JSON files are copied into the build output (dist/srd) by
 * build.mjs and loaded from disk at runtime, so the type checker never has to
 * parse the large data literals.
 */

export const COMPENDIUM_CATEGORIES = [
  "spells",
  "monsters",
  "magic-items",
  "equipment",
  "feats",
  "conditions",
  "damage-types",
  "races",
  "subraces",
  "classes",
  "subclasses",
  "backgrounds",
] as const;

export type CompendiumCategory = (typeof COMPENDIUM_CATEGORIES)[number];

export function isCompendiumCategory(value: string): value is CompendiumCategory {
  return (COMPENDIUM_CATEGORIES as readonly string[]).includes(value);
}

export type CompendiumSource = "srd" | "original" | "homebrew";

export type CompendiumEntry = {
  id: string;
  category: CompendiumCategory;
  name: string;
  source: CompendiumSource;
  isOwner?: boolean;
  ownerUserId?: string | null;
  createdAt?: string | null;
  level?: number;
  school?: string;
  classes?: string[];
  challengeRating?: number;
  monsterType?: string;
  rarity?: string;
  summary?: string;
  data: Record<string, unknown>;
};

export type CompendiumFilters = {
  search?: string;
  level?: number;
  school?: string;
  className?: string;
  challengeRating?: number;
  monsterType?: string;
  rarity?: string;
};

const SRD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "srd");

const cache = new Map<CompendiumCategory, CompendiumEntry[]>();
const generatedCache = new Map<CompendiumCategory, CompendiumEntry[]>();
const officialCache = new Map<CompendiumCategory, CompendiumEntry[]>();

function readJsonFile(file: string): CompendiumEntry[] {
  try {
    const raw = readFileSync(path.join(SRD_DIR, file), "utf8");
    return JSON.parse(raw) as CompendiumEntry[];
  } catch {
    return [];
  }
}

function loadCategory(category: CompendiumCategory): CompendiumEntry[] {
  const cached = cache.get(category);
  if (cached) return cached;
  const entries = readJsonFile(`${category}.json`).map((e) => ({
    ...e,
    source: "srd" as const,
  }));
  cache.set(category, entries);
  return entries;
}

function loadGenerated(category: CompendiumCategory): CompendiumEntry[] {
  const cached = generatedCache.get(category);
  if (cached) return cached;
  const entries = readJsonFile(`${category}.generated.json`).map((e) => ({
    ...e,
    source: "original" as const,
  }));
  generatedCache.set(category, entries);
  return entries;
}

/**
 * Slugifies a display name into a canonical token. Kept local (rather than
 * importing from content.ts) to avoid a circular import: content.ts depends on
 * this module.
 */
function slugFromName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Canonical de-duplication key for a compendium-style entry within a category.
 * Entries that share this key are treated as the same logical entry. Prefers an
 * explicit `slug` (homebrew rows carry one) and falls back to a slugified name,
 * so same-named entries collapse even when their ids differ (e.g. elf, elf-2,
 * ... elf-8). Used by the official-pool builder, the reference routes, and
 * homebrew merging so every surface de-duplicates identically.
 */
export function canonicalKey(entry: {
  slug?: string | null;
  name: string;
}): string {
  const slug = typeof entry.slug === "string" ? entry.slug.trim() : "";
  return slug || slugFromName(entry.name);
}

/** True SRD 5.1 entries only (CC-licensed baseline). */
export function getSrdEntries(category: CompendiumCategory): CompendiumEntry[] {
  return loadCategory(category);
}

/** AI-authored original entries that extend the baseline. */
export function getGeneratedEntries(
  category: CompendiumCategory,
): CompendiumEntry[] {
  return loadGenerated(category);
}

/**
 * The full "Official" pool served to players: SRD baseline plus original
 * AI-authored additions. De-duplicated by {@link canonicalKey} (slug, falling
 * back to a slugified name) so same-named entries with differing ids collapse
 * to one. Winner rule: SRD baseline wins over a generated entry; within a
 * source, the first by stable order wins. Enforcing this at read time means the
 * dropdowns/pickers show each name once even if a data file still has dupes.
 */
export function getOfficialEntries(
  category: CompendiumCategory,
): CompendiumEntry[] {
  const cached = officialCache.get(category);
  if (cached) return cached;
  const seen = new Set<string>();
  const combined: CompendiumEntry[] = [];
  for (const e of [...loadCategory(category), ...loadGenerated(category)]) {
    const key = canonicalKey(e);
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(e);
  }
  officialCache.set(category, combined);
  return combined;
}

export function getOfficialEntry(
  category: CompendiumCategory,
  id: string,
): CompendiumEntry | null {
  return getOfficialEntries(category).find((e) => e.id === id) ?? null;
}

/** Filters and searches a list of entries (SRD and/or homebrew). */
export function filterEntries(
  entries: CompendiumEntry[],
  filters: CompendiumFilters,
): CompendiumEntry[] {
  const search = filters.search?.trim().toLowerCase();
  return entries.filter((e) => {
    if (search) {
      const haystack = `${e.name} ${e.summary ?? ""}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    if (filters.level !== undefined && e.level !== filters.level) return false;
    if (
      filters.school &&
      (e.school ?? "").toLowerCase() !== filters.school.toLowerCase()
    )
      return false;
    if (
      filters.className &&
      !(e.classes ?? []).some(
        (c) => c.toLowerCase() === filters.className?.toLowerCase(),
      )
    )
      return false;
    if (
      filters.challengeRating !== undefined &&
      e.challengeRating !== filters.challengeRating
    )
      return false;
    if (
      filters.monsterType &&
      (e.monsterType ?? "").toLowerCase() !== filters.monsterType.toLowerCase()
    )
      return false;
    if (
      filters.rarity &&
      (e.rarity ?? "").toLowerCase() !== filters.rarity.toLowerCase()
    )
      return false;
    return true;
  });
}

/** Distinct filter facet values for a category, used to drive UI filters. */
export function getOfficialFacets(category: CompendiumCategory): {
  schools: string[];
  classes: string[];
  monsterTypes: string[];
  rarities: string[];
  levels: number[];
  challengeRatings: number[];
} {
  const entries = getOfficialEntries(category);
  const schools = new Set<string>();
  const classes = new Set<string>();
  const monsterTypes = new Set<string>();
  const rarities = new Set<string>();
  const levels = new Set<number>();
  const challengeRatings = new Set<number>();
  for (const e of entries) {
    if (e.school) schools.add(e.school);
    for (const c of e.classes ?? []) classes.add(c);
    if (e.monsterType) monsterTypes.add(e.monsterType);
    if (e.rarity) rarities.add(e.rarity);
    if (e.level !== undefined) levels.add(e.level);
    if (e.challengeRating !== undefined) challengeRatings.add(e.challengeRating);
  }
  return {
    schools: [...schools].sort(),
    classes: [...classes].sort(),
    monsterTypes: [...monsterTypes].sort(),
    rarities: [...rarities].sort(),
    levels: [...levels].sort((a, b) => a - b),
    challengeRatings: [...challengeRatings].sort((a, b) => a - b),
  };
}
