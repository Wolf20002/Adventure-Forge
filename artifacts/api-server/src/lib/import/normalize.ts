import type { NpcAbilityScores } from "@workspace/db";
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

/* -------------------------------------------------------------------------- */
/* Content fingerprinting (exact-duplicate detection at import staging)        */
/* -------------------------------------------------------------------------- */

const DEFAULT_ABILITY_SCORES: NpcAbilityScores = {
  strength: 10,
  dexterity: 10,
  constitution: 10,
  intelligence: 10,
  wisdom: 10,
  charisma: 10,
};

/**
 * Coerces a loosely-typed ability-score blob into the canonical six-stat shape,
 * accepting both long ("strength") and short ("str") keys. Defaults missing
 * stats to 10. This is the same coercion the commit step applies, kept here so
 * the fingerprint compares candidates in the exact shape they would be stored.
 */
export function coerceAbilityScores(value: unknown): NpcAbilityScores {
  if (!value || typeof value !== "object") return { ...DEFAULT_ABILITY_SCORES };
  const v = value as Record<string, unknown>;
  const pick = (...keys: string[]): number => {
    for (const k of keys) {
      if (typeof v[k] === "number") return v[k] as number;
    }
    return 10;
  };
  return {
    strength: pick("strength", "str"),
    dexterity: pick("dexterity", "dex"),
    constitution: pick("constitution", "con"),
    intelligence: pick("intelligence", "int"),
    wisdom: pick("wisdom", "wis"),
    charisma: pick("charisma", "cha"),
  };
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((x): x is string => typeof x === "string")
    : [];
}

export type NpcContent = {
  race: string;
  role: string;
  challengeRating: string;
  abilityScores: NpcAbilityScores;
  inventory: string[];
  personality: string;
  background: string;
};

/**
 * Builds the canonical NPC field set the commit step would persist from an
 * imported candidate. Both the commit route and the duplicate fingerprinter use
 * this so the two can never drift out of sync.
 */
export function buildNpcContent(
  data: Record<string, unknown>,
  summary: string,
): NpcContent {
  return {
    race: asString(data.race, "Unknown"),
    role: asString(data.role, "NPC"),
    challengeRating: asString(data.challengeRating, "0"),
    abilityScores: coerceAbilityScores(data.abilityScores),
    inventory: asStringArray(data.inventory),
    personality: asString(data.personality, summary),
    background: asString(data.background),
  };
}

export type HookContent = {
  premise: string;
  keyNpcs: string[];
  consequence: string;
};

/**
 * Builds the canonical adventure-hook field set the commit step would persist
 * from an imported candidate. Shared with the commit route (see buildNpcContent).
 */
export function buildHookContent(
  data: Record<string, unknown>,
  summary: string,
): HookContent {
  return {
    premise: asString(data.premise, summary),
    keyNpcs: asStringArray(data.keyNpcs),
    consequence: asString(data.consequence),
  };
}

/**
 * Recursively rewrites a value into a stable canonical form for fingerprinting:
 *  - object keys are sorted,
 *  - strings are trimmed,
 *  - empty strings / arrays / objects, null and undefined are dropped.
 * Two values that differ only by key order, surrounding whitespace, or the
 * presence of empty/absent fields canonicalize to the same shape, so trivial
 * formatting differences never cause false matches or false misses. Array order
 * is preserved (treated as meaningful) to stay conservative.
 */
function canonicalize(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    const items = value
      .map(canonicalize)
      .filter((v) => v !== undefined);
    return items.length > 0 ? items : undefined;
  }
  if (typeof value === "object") {
    const entries: [string, unknown][] = [];
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = canonicalize((value as Record<string, unknown>)[key]);
      if (v !== undefined) entries.push([key, v]);
    }
    if (entries.length === 0) return undefined;
    const out: Record<string, unknown> = {};
    for (const [k, v] of entries) out[k] = v;
    return out;
  }
  return undefined;
}

/**
 * Stable string fingerprint of any JSON-ish value. Equal canonical content
 * yields an identical string; see canonicalize for the normalization applied.
 */
export function canonicalFingerprint(value: unknown): string {
  return JSON.stringify(canonicalize(value) ?? null);
}

/**
 * Fingerprint of a compendium entry in the shape it is stored after commit:
 * the data blob with the summary merged in (commit stores summary inside data),
 * run through normalizeCompendiumData, then canonicalized. Pass `summary` for an
 * imported candidate or an SRD/official entry whose summary lives outside data;
 * omit it for existing homebrew rows whose data already contains the summary.
 */
export function compendiumFingerprint(
  category: CompendiumCategory,
  name: string,
  data: Record<string, unknown>,
  summary?: string | null,
): string {
  const merged: Record<string, unknown> = { ...(data ?? {}) };
  if (typeof summary === "string" && summary.length > 0) {
    merged.summary = summary;
  }
  return canonicalFingerprint(normalizeCompendiumData(category, name, merged));
}

/** Fingerprint of an imported NPC candidate (committed-shape content). */
export function npcCandidateFingerprint(
  data: Record<string, unknown>,
  summary: string,
): string {
  return canonicalFingerprint(buildNpcContent(data, summary));
}

/** Fingerprint of an existing NPC record from its stored columns. */
export function npcRowFingerprint(row: NpcContent): string {
  return canonicalFingerprint({
    race: row.race,
    role: row.role,
    challengeRating: row.challengeRating,
    abilityScores: row.abilityScores,
    inventory: row.inventory,
    personality: row.personality,
    background: row.background,
  });
}

/** Fingerprint of an imported adventure-hook candidate (committed-shape). */
export function hookCandidateFingerprint(
  data: Record<string, unknown>,
  summary: string,
): string {
  return canonicalFingerprint(buildHookContent(data, summary));
}

/** Fingerprint of an existing adventure hook from its stored columns. */
export function hookRowFingerprint(row: HookContent): string {
  return canonicalFingerprint({
    premise: row.premise,
    keyNpcs: row.keyNpcs,
    consequence: row.consequence,
  });
}
