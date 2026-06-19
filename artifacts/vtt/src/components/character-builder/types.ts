import type { AbilityKey, AbilityScoreMethod } from "@/lib/dnd-rules";
import { ABILITY_KEYS } from "@/lib/dnd-rules";

export type AbilityBonus = { ability?: string; bonus?: number };

export type BuildState = {
  name: string;
  race: string;
  subrace: string | null;
  className: string;
  subclass: string | null;
  background: string;
  alignment: string;
  gender: string;
  level: number;
  abilityScoreMethod: AbilityScoreMethod;
  baseScores: Record<AbilityKey, number>;
  selectedSkills: string[];
  cantrips: string[];
  spells: string[];
  feats: string[];
  selectedEquipment: string[];
  backstory: string;
};

const ABBR_TO_ABILITY: Record<string, AbilityKey> = {
  str: "strength",
  dex: "dexterity",
  con: "constitution",
  int: "intelligence",
  wis: "wisdom",
  cha: "charisma",
};

export function normalizeAbility(value: string): AbilityKey | null {
  const v = value.trim().toLowerCase();
  if ((ABILITY_KEYS as string[]).includes(v)) return v as AbilityKey;
  return ABBR_TO_ABILITY[v] ?? null;
}

export function emptyBonuses(): Record<AbilityKey, number> {
  return {
    strength: 0,
    dexterity: 0,
    constitution: 0,
    intelligence: 0,
    wisdom: 0,
    charisma: 0,
  };
}

/** Sum racial + subrace ability score increases keyed by ability. */
export function racialBonuses(
  raceIncreases: AbilityBonus[] | undefined,
  subraceBonuses: AbilityBonus[] | undefined,
): Record<AbilityKey, number> {
  const totals = emptyBonuses();
  for (const inc of raceIncreases ?? []) {
    const key = inc.ability ? normalizeAbility(inc.ability) : null;
    if (key && typeof inc.bonus === "number") totals[key] += inc.bonus;
  }
  for (const b of subraceBonuses ?? []) {
    const key = b.ability ? normalizeAbility(b.ability) : null;
    if (key && typeof b.bonus === "number") totals[key] += b.bonus;
  }
  return totals;
}

export function finalScores(
  base: Record<AbilityKey, number>,
  bonuses: Record<AbilityKey, number>,
): Record<AbilityKey, number> {
  const out = emptyBonuses();
  for (const key of ABILITY_KEYS) {
    out[key] = base[key] + bonuses[key];
  }
  return out;
}
