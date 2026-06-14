/**
 * Client-side mirror of the server D&D 5e rules engine
 * (artifacts/api-server/src/lib/dnd/rules.ts and validation.ts).
 *
 * These are pure helpers used by the character builder for live preview only.
 * The server remains authoritative: every build is re-validated and every
 * derived stat re-computed on create/update. Keep this file in sync with the
 * server constants.
 */

export type AbilityKey =
  | "strength"
  | "dexterity"
  | "constitution"
  | "intelligence"
  | "wisdom"
  | "charisma";

export const ABILITY_KEYS: AbilityKey[] = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];

export const ABILITY_ABBR: Record<AbilityKey, string> = {
  strength: "STR",
  dexterity: "DEX",
  constitution: "CON",
  intelligence: "INT",
  wisdom: "WIS",
  charisma: "CHA",
};

export const ABILITY_LABELS: Record<AbilityKey, string> = {
  strength: "Strength",
  dexterity: "Dexterity",
  constitution: "Constitution",
  intelligence: "Intelligence",
  wisdom: "Wisdom",
  charisma: "Charisma",
};

export type CasterType = "full" | "half" | "pact" | "none";

export type AbilityScoreMethod = "standard-array" | "point-buy" | "manual";

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonus(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

/** Standard array of ability scores (SRD). */
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];

/** Point-buy: cost of each score from the 27-point budget (SRD). */
export const POINT_BUY_COST: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;

export function pointBuyCost(score: number): number {
  return POINT_BUY_COST[score] ?? 0;
}

export function pointBuySpent(scores: number[]): number {
  return scores.reduce((sum, s) => sum + pointBuyCost(s), 0);
}

export function pointBuyRemaining(scores: number[]): number {
  return POINT_BUY_BUDGET - pointBuySpent(scores);
}

export const CASTER_TYPE: Record<string, CasterType> = {
  bard: "full",
  cleric: "full",
  druid: "full",
  sorcerer: "full",
  wizard: "full",
  paladin: "half",
  ranger: "half",
  warlock: "pact",
  barbarian: "none",
  fighter: "none",
  monk: "none",
  rogue: "none",
};

export const SPELLCASTING_ABILITY: Record<string, AbilityKey> = {
  bard: "charisma",
  cleric: "wisdom",
  druid: "wisdom",
  sorcerer: "charisma",
  wizard: "intelligence",
  paladin: "charisma",
  ranger: "wisdom",
  warlock: "charisma",
};

/** Level at which each class chooses its subclass (SRD). */
export const SUBCLASS_LEVEL: Record<string, number> = {
  barbarian: 3,
  bard: 3,
  cleric: 1,
  druid: 2,
  fighter: 3,
  monk: 3,
  paladin: 3,
  ranger: 3,
  rogue: 3,
  sorcerer: 1,
  warlock: 1,
  wizard: 2,
};

/** Levels at which a class gains an Ability Score Improvement (or feat). */
export const ASI_LEVELS: Record<string, number[]> = {
  fighter: [4, 6, 8, 12, 14, 16, 19],
  rogue: [4, 8, 10, 12, 16, 19],
};
const DEFAULT_ASI_LEVELS = [4, 8, 12, 16, 19];

export function asiLevels(className: string): number[] {
  return ASI_LEVELS[className.trim().toLowerCase()] ?? DEFAULT_ASI_LEVELS;
}

/** Hit die size per class (SRD). */
export const HIT_DICE: Record<string, number> = {
  barbarian: 12,
  bard: 8,
  cleric: 8,
  druid: 8,
  fighter: 10,
  monk: 8,
  paladin: 10,
  ranger: 10,
  rogue: 8,
  sorcerer: 6,
  warlock: 8,
  wizard: 6,
};

/** Classes that prepare spells each day rather than knowing a fixed list. */
export const PREPARED_CASTERS = new Set([
  "cleric",
  "druid",
  "paladin",
  "wizard",
]);

const CANTRIPS_KNOWN: Record<string, number[]> = {
  bard: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4],
  cleric: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5],
  druid: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4],
  sorcerer: [4, 4, 4, 5, 5, 5, 5, 5, 5, 6],
  warlock: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4],
  wizard: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5],
};

export function cantripsKnownFor(className: string, level: number): number {
  const table = CANTRIPS_KNOWN[className.trim().toLowerCase()];
  if (!table) return 0;
  const lvl = Math.max(1, Math.min(20, level));
  const idx = Math.min(lvl, 10) - 1;
  return table[idx] ?? 0;
}

const SPELLS_KNOWN: Record<string, number[]> = {
  bard: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
  sorcerer: [
    2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15,
  ],
  warlock: [
    2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15,
  ],
  ranger: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
};

export function spellsKnownFor(className: string, level: number): number {
  const table = SPELLS_KNOWN[className.trim().toLowerCase()];
  if (!table) return 0;
  return table[Math.max(1, Math.min(20, level)) - 1] ?? 0;
}

const FULL_CASTER_SLOTS: number[][] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const HALF_CASTER_SLOTS: number[][] = [
  [],
  [2],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
];

export type SpellSlot = { level: number; total: number };

function pactSlots(level: number): SpellSlot[] {
  const lvl = Math.max(1, Math.min(20, level));
  let count: number;
  if (lvl >= 17) count = 4;
  else if (lvl >= 11) count = 3;
  else if (lvl >= 2) count = 2;
  else count = 1;
  let slotLevel: number;
  if (lvl >= 9) slotLevel = 5;
  else if (lvl >= 7) slotLevel = 4;
  else if (lvl >= 5) slotLevel = 3;
  else if (lvl >= 3) slotLevel = 2;
  else slotLevel = 1;
  return [{ level: slotLevel, total: count }];
}

function tableSlots(table: number[][], level: number): SpellSlot[] {
  const row = table[Math.max(1, Math.min(20, level)) - 1] ?? [];
  return row
    .map((total, i) => ({ level: i + 1, total }))
    .filter((s) => s.total > 0);
}

export function spellSlotsFor(className: string, level: number): SpellSlot[] {
  const key = className.trim().toLowerCase();
  const caster = CASTER_TYPE[key] ?? "none";
  if (caster === "full") return tableSlots(FULL_CASTER_SLOTS, level);
  if (caster === "half") return tableSlots(HALF_CASTER_SLOTS, level);
  if (caster === "pact") return pactSlots(level);
  return [];
}

export function maxSpellLevelFor(className: string, level: number): number {
  return spellSlotsFor(className, level).reduce(
    (max, s) => Math.max(max, s.level),
    0,
  );
}

export function isSpellcaster(className: string): boolean {
  const key = className.trim().toLowerCase();
  const caster = CASTER_TYPE[key] ?? "none";
  if (caster === "none") return false;
  return Boolean(SPELLCASTING_ABILITY[key]);
}

export function casterTypeFor(className: string): CasterType {
  return CASTER_TYPE[className.trim().toLowerCase()] ?? "none";
}

/** Spellcasting ability for a class, defaulting to intelligence. */
export function spellcastingAbilityFor(className: string): AbilityKey {
  return SPELLCASTING_ABILITY[className.trim().toLowerCase()] ?? "intelligence";
}

export function preparesSpells(className: string): boolean {
  return PREPARED_CASTERS.has(className.trim().toLowerCase());
}

export type SpellLimits = {
  cantripsKnown: number;
  spellsKnown: number | null;
  spellsPrepared: number | null;
  maxSpellLevel: number;
  preparesSpells: boolean;
};

/** Mirrors the server's spell-limit computation for a class/level. */
export function spellLimitsFor(
  className: string,
  level: number,
  abilityMod: number,
): SpellLimits | null {
  const key = className.trim().toLowerCase();
  if (!isSpellcaster(key)) return null;
  const slots = spellSlotsFor(key, level);
  const cantripsKnown = cantripsKnownFor(key, level);
  if (!slots.length && cantripsKnown === 0) return null;
  const prepares = PREPARED_CASTERS.has(key);
  const maxSpellLevel = slots.reduce((max, s) => Math.max(max, s.level), 0);
  let spellsKnown: number | null = null;
  let spellsPrepared: number | null = null;
  if (prepares) {
    const factor = key === "paladin" ? Math.floor(level / 2) : level;
    spellsPrepared = Math.max(1, abilityMod + factor);
  } else {
    spellsKnown = spellsKnownFor(key, level);
  }
  return {
    cantripsKnown,
    spellsKnown,
    spellsPrepared,
    maxSpellLevel,
    preparesSpells: prepares,
  };
}

/**
 * Maximum hit points using the average-roll method (mirrors server
 * computeMaxHp): max die at level 1, then average per level above 1, plus the
 * CON modifier per level.
 */
export function computeMaxHp(
  className: string,
  level: number,
  conMod: number,
): number {
  const key = className.trim().toLowerCase();
  const hitDie = HIT_DICE[key] ?? 8;
  const lvl = Math.max(1, Math.min(20, level));
  const avgPerLevel = Math.floor(hitDie / 2) + 1;
  let hp = hitDie + conMod;
  for (let i = 2; i <= lvl; i++) {
    hp += Math.max(1, avgPerLevel + conMod);
  }
  return Math.max(1, hp);
}

/** Number of ASI/feat opportunities gained at or before the given level. */
export function asiCountForLevel(className: string, level: number): number {
  return asiLevels(className).filter((l) => l <= level).length;
}
