import {
  RACES,
  CLASSES,
  BACKGROUNDS,
  type RaceRef,
  type ClassReference,
  type BackgroundRef,
} from "./referenceData";
import { getOfficialEntries, type CompendiumEntry } from "./srd";

/**
 * Shared content resolution for races, classes, and backgrounds. The character
 * creator, validation, and the stat engine must all agree on the same option
 * pool: the curated SRD reference data, plus AI-authored "Original" entries
 * bundled as *.generated.json, plus the user's homebrew. These helpers map the
 * raw compendium `data` blob into the clean reference shapes and resolve an
 * option by name across all three layers so a data-only addition is fully
 * playable without touching code.
 */

export type ContentPools = Partial<
  Record<"races" | "classes" | "backgrounds", CompendiumEntry[]>
>;

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function num(v: unknown, fallback: number): number {
  return typeof v === "number" ? v : fallback;
}

function strArray(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];
}

export function descToString(data: Record<string, unknown>): string {
  if (typeof data.description === "string") return data.description;
  if (Array.isArray(data.desc)) {
    return data.desc.filter((p) => typeof p === "string").join("\n\n");
  }
  if (typeof data.desc === "string") return data.desc;
  if (typeof data.flavor === "string") return data.flavor;
  if (typeof data.summary === "string") return data.summary;
  return "";
}

export function featureToString(v: unknown): string {
  if (typeof v === "string") return v;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.name === "string") return o.name;
  }
  return "";
}

export function toRaceRef(name: string, data: Record<string, unknown>): RaceRef {
  const increases = Array.isArray(data.abilityScoreIncreases)
    ? (data.abilityScoreIncreases as unknown[])
        .map((x) => {
          if (!x || typeof x !== "object") return null;
          const o = x as Record<string, unknown>;
          if (typeof o.ability !== "string" || typeof o.bonus !== "number")
            return null;
          return { ability: o.ability, bonus: o.bonus };
        })
        .filter((x): x is { ability: string; bonus: number } => x !== null)
    : [];
  return {
    id: slugify(name),
    name,
    description: descToString(data),
    speed: num(data.speed, 30),
    size: str(data.size, "Medium"),
    abilityScoreIncreases: increases,
    traits: strArray(data.traits),
  };
}

export function toClassRef(
  name: string,
  data: Record<string, unknown>,
): ClassReference {
  return {
    id: slugify(name),
    name,
    description: descToString(data),
    hitDie: num(data.hitDie, 8),
    primaryAbility: str(data.primaryAbility, ""),
    savingThrowProficiencies: strArray(data.savingThrowProficiencies),
    skillChoices: strArray(data.skillChoices),
    skillChoiceCount: num(data.skillChoiceCount, 2),
    isSpellcaster:
      typeof data.isSpellcaster === "boolean" ? data.isSpellcaster : false,
  };
}

export function toBackgroundRef(
  name: string,
  data: Record<string, unknown>,
): BackgroundRef {
  return {
    id: slugify(name),
    name,
    description: descToString(data),
    skillProficiencies: strArray(data.skillProficiencies),
    feature: featureToString(data.feature),
  };
}

function byName<T extends { name: string }>(
  list: T[],
  name: string,
): T | undefined {
  const target = name.trim().toLowerCase();
  return list.find((e) => e.name.trim().toLowerCase() === target);
}

/**
 * Resolves a race by name across the curated SRD reference data, the bundled
 * Original pool, and any supplied homebrew entries. Returns null when unknown.
 */
export function resolveRaceRef(
  name: string,
  pools?: ContentPools,
): RaceRef | null {
  const curated = byName(RACES, name);
  if (curated) return curated;
  const official = byName(getOfficialEntries("races"), name);
  if (official) return toRaceRef(official.name, official.data);
  const homebrew = pools?.races && byName(pools.races, name);
  if (homebrew) return toRaceRef(homebrew.name, homebrew.data);
  return null;
}

export function resolveClassRef(
  name: string,
  pools?: ContentPools,
): ClassReference | null {
  const curated = byName(CLASSES, name);
  if (curated) return curated;
  const official = byName(getOfficialEntries("classes"), name);
  if (official) return toClassRef(official.name, official.data);
  const homebrew = pools?.classes && byName(pools.classes, name);
  if (homebrew) return toClassRef(homebrew.name, homebrew.data);
  return null;
}

export function resolveBackgroundRef(
  name: string,
  pools?: ContentPools,
): BackgroundRef | null {
  const curated = byName(BACKGROUNDS, name);
  if (curated) return curated;
  const official = byName(getOfficialEntries("backgrounds"), name);
  if (official) return toBackgroundRef(official.name, official.data);
  const homebrew = pools?.backgrounds && byName(pools.backgrounds, name);
  if (homebrew) return toBackgroundRef(homebrew.name, homebrew.data);
  return null;
}

/**
 * Raw `data` blob for a class id/name from the bundled Official pool, used by
 * the stat engine to read mechanical fields (hit die, caster type, etc.) for
 * data-only classes. Returns null for SRD/curated classes whose mechanical
 * fields live in the const maps instead.
 */
export function officialClassData(
  className: string,
): Record<string, unknown> | null {
  const key = className.trim().toLowerCase();
  const found = getOfficialEntries("classes").find(
    (e) => e.id === key || e.name.trim().toLowerCase() === key,
  );
  return found?.data ?? null;
}
