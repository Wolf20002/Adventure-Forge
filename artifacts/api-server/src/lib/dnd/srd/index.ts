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

export type CompendiumEntry = {
  id: string;
  category: CompendiumCategory;
  name: string;
  source: "srd" | "homebrew";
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

function loadCategory(category: CompendiumCategory): CompendiumEntry[] {
  const cached = cache.get(category);
  if (cached) return cached;
  let entries: CompendiumEntry[] = [];
  try {
    const raw = readFileSync(path.join(SRD_DIR, `${category}.json`), "utf8");
    entries = JSON.parse(raw) as CompendiumEntry[];
  } catch {
    entries = [];
  }
  cache.set(category, entries);
  return entries;
}

export function getSrdEntries(category: CompendiumCategory): CompendiumEntry[] {
  return loadCategory(category);
}

export function getSrdEntry(
  category: CompendiumCategory,
  id: string,
): CompendiumEntry | null {
  return loadCategory(category).find((e) => e.id === id) ?? null;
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
export function getSrdFacets(category: CompendiumCategory): {
  schools: string[];
  classes: string[];
  monsterTypes: string[];
  rarities: string[];
  levels: number[];
  challengeRatings: number[];
} {
  const entries = loadCategory(category);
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
