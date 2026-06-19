import { RACES, CLASSES } from "../dnd/referenceData";
import {
  getOfficialEntries,
  type CompendiumCategory,
} from "../dnd/srd";

/**
 * Imported compendium content is extracted by the AI tool with generic field
 * names that do not always match the canonical per-category shapes the rest of
 * the app reads. For example, subraces need a `race` parent link and store
 * ability bonuses under `abilityBonuses`/`racialTraits`, but the importer omits
 * the parent link and uses the race-style `abilityScoreIncreases`/`traits`.
 *
 * `normalizeCompendiumData` reconciles an entry's `data` blob to the canonical
 * shape. It is:
 *  - pure: it never mutates its input (returns a shallow clone),
 *  - idempotent: running it again on already-normalized data is a no-op,
 *  - non-destructive: it only fills missing canonical fields by renaming/copying
 *    fields the entry already has, or by inferring a parent link from the
 *    entry's own text. It never invents game content.
 *
 * Because of these properties it is safe to apply both when an entry is written
 * (so new rows are stored canonical) and when homebrew rows are read (so rows
 * imported before this normalization existed become usable without a migration).
 */
export function normalizeCompendiumData(
  category: CompendiumCategory,
  name: string,
  data: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(data ?? {}) };
  const summary = typeof out.summary === "string" ? out.summary : "";
  const descText = descToText(out.desc);
  const highSignal = `${name} ${summary}`;

  switch (category) {
    case "subraces": {
      if (!isNonEmptyString(out.race)) {
        const parent = inferParent(highSignal, descText, getRaceNames());
        if (parent) out.race = parent;
      }
      if (!Array.isArray(out.abilityBonuses) && Array.isArray(out.abilityScoreIncreases)) {
        out.abilityBonuses = out.abilityScoreIncreases;
      }
      if (!Array.isArray(out.racialTraits) && Array.isArray(out.traits)) {
        out.racialTraits = out.traits;
      }
      break;
    }
    case "races": {
      const increases = Array.isArray(out.abilityScoreIncreases)
        ? out.abilityScoreIncreases
        : Array.isArray(out.abilityBonuses)
          ? out.abilityBonuses
          : undefined;
      if (increases) {
        out.abilityScoreIncreases = increases;
        out.abilityBonuses = increases;
      }
      const traits = Array.isArray(out.traits)
        ? out.traits
        : Array.isArray(out.racialTraits)
          ? out.racialTraits
          : undefined;
      if (traits) {
        out.traits = traits;
        out.racialTraits = traits;
      }
      break;
    }
    case "subclasses": {
      if (!isNonEmptyString(out.class)) {
        const parent = inferParent(highSignal, descText, getClassNames());
        if (parent) out.class = parent;
      }
      break;
    }
    case "classes": {
      if (!Array.isArray(out.savingThrowProficiencies) && Array.isArray(out.savingThrows)) {
        out.savingThrowProficiencies = out.savingThrows;
      }
      break;
    }
    case "backgrounds": {
      if (!Array.isArray(out.skillProficiencies) && Array.isArray(out.startingProficiencies)) {
        out.skillProficiencies = out.startingProficiencies;
      }
      break;
    }
    case "monsters": {
      // The importer stores armorClass as a plain number, but the compendium
      // detail view only renders the SRD shape: an array of { value }.
      if (typeof out.armorClass === "number") {
        out.armorClass = [{ value: out.armorClass }];
      }
      break;
    }
    default:
      break;
  }

  return out;
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function descToText(desc: unknown): string {
  if (Array.isArray(desc)) {
    return desc.filter((d): d is string => typeof d === "string").join(" ");
  }
  if (typeof desc === "string") return desc;
  return "";
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Returns every candidate name that appears in `text` as a standalone token.
 * Boundaries treat letters, digits and hyphens as "word" characters so that
 * "Elf" does NOT match inside "Half-Elf" (the hyphen is part of the token).
 */
function matchCandidates(text: string, candidates: string[]): string[] {
  if (!text) return [];
  const found: string[] = [];
  for (const c of candidates) {
    const re = new RegExp(
      `(?<![A-Za-z0-9-])${escapeRegExp(c)}(?![A-Za-z0-9-])`,
      "i",
    );
    if (re.test(text)) found.push(c);
  }
  return found;
}

/**
 * Picks a single candidate, or undefined when the match is ambiguous. Because
 * the boundary-aware matcher already prevents substring overlaps (e.g. "Elf"
 * inside "Half-Elf"), any tier that yields more than one distinct candidate is
 * genuinely ambiguous and we refuse to guess.
 */
function chooseUnique(found: string[]): string | undefined {
  if (found.length === 0) return undefined;
  const uniq = [...new Map(found.map((c) => [c.toLowerCase(), c])).values()];
  return uniq.length === 1 ? uniq[0] : undefined;
}

/**
 * Infers a parent name (race for subraces, class for subclasses). High-signal
 * text (name + summary) is preferred; the longer prose description is only
 * consulted when the high-signal text yields nothing.
 */
function inferParent(
  highSignal: string,
  descText: string,
  candidates: string[],
): string | undefined {
  return (
    chooseUnique(matchCandidates(highSignal, candidates)) ??
    chooseUnique(matchCandidates(descText, candidates))
  );
}

let raceNames: string[] | null = null;
function getRaceNames(): string[] {
  if (raceNames) return raceNames;
  const set = new Set<string>();
  for (const r of RACES) set.add(r.name);
  for (const e of getOfficialEntries("races")) set.add(e.name);
  raceNames = [...set];
  return raceNames;
}

let classNames: string[] | null = null;
function getClassNames(): string[] {
  if (classNames) return classNames;
  const set = new Set<string>();
  for (const c of CLASSES) set.add(c.name);
  for (const e of getOfficialEntries("classes")) set.add(e.name);
  classNames = [...set];
  return classNames;
}
