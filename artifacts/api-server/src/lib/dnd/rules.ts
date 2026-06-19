import type { StoredRollResult, StoredDieRoll } from "@workspace/db";
import { SKILLS, type AbilityKey } from "./referenceData";
import { officialClassData } from "./content";

export type AbilityScores = {
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
};

export type EquippedItem = {
  name: string;
  itemType: string;
  equipped: boolean;
  armorClass: number | null;
  armorClassBonus: number | null;
  maxDexBonus: number | null;
  damage: string | null;
  damageType: string | null;
  properties: string[];
};

export type NamedModifier = {
  name: string;
  modifier: number;
  proficient: boolean;
  ability: string | null;
};

export type AttackBonus = {
  name: string;
  ability: string | null;
  attackBonus: number;
  damage: string | null;
  damageType: string | null;
};

export type SpellSlot = {
  level: number;
  total: number;
};

export type Spellcasting = {
  ability: string;
  spellSaveDc: number;
  spellAttackBonus: number;
  slots: SpellSlot[];
  cantripsKnown: number;
  spellsKnown: number | null;
  spellsPrepared: number | null;
  maxSpellLevel: number;
  preparesSpells: boolean;
};

export type DerivedStats = {
  proficiencyBonus: number;
  armorClass: number;
  initiative: number;
  passivePerception: number;
  abilityModifiers: AbilityScores;
  savingThrows: NamedModifier[];
  skills: NamedModifier[];
  attackBonuses: AttackBonus[];
  spellcasting: Spellcasting | null;
};

export type CasterType = "full" | "half" | "pact" | "none";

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

/** Coerce a value into a numeric progression table, or null if not one. */
function numberTable(v: unknown): number[] | null {
  return Array.isArray(v) && v.every((n) => typeof n === "number")
    ? (v as number[])
    : null;
}

/**
 * Normalize an ability reference (full name or 3-letter abbreviation) into the
 * canonical AbilityKey, or null if unrecognized.
 */
function normalizeAbilityKey(v: unknown): AbilityKey | null {
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase();
  const byAbbr: Record<string, AbilityKey> = {
    str: "strength",
    dex: "dexterity",
    con: "constitution",
    int: "intelligence",
    wis: "wisdom",
    cha: "charisma",
  };
  const full: AbilityKey[] = [
    "strength",
    "dexterity",
    "constitution",
    "intelligence",
    "wisdom",
    "charisma",
  ];
  if ((full as string[]).includes(s)) return s as AbilityKey;
  return byAbbr[s] ?? null;
}

export function asiLevels(className: string): number[] {
  const fromData = numberTable(officialClassData(className)?.asiLevels);
  if (fromData) return fromData;
  return ASI_LEVELS[className.trim().toLowerCase()] ?? DEFAULT_ASI_LEVELS;
}

/**
 * Caster type for a class, reading the bundled Original data first (so a
 * data-only class declares its own spellcasting) and falling back to the SRD
 * const map. Defaults to "none" (martial).
 */
export function casterTypeFor(className: string): CasterType {
  const fromData = officialClassData(className)?.casterType;
  if (
    fromData === "full" ||
    fromData === "half" ||
    fromData === "pact" ||
    fromData === "none"
  ) {
    return fromData;
  }
  return CASTER_TYPE[className.trim().toLowerCase()] ?? "none";
}

export function spellcastingAbilityFor(className: string): AbilityKey | null {
  const fromData = normalizeAbilityKey(
    officialClassData(className)?.spellcastingAbility,
  );
  if (fromData) return fromData;
  return SPELLCASTING_ABILITY[className.trim().toLowerCase()] ?? null;
}

export function subclassLevelFor(className: string): number {
  const fromData = officialClassData(className)?.subclassLevel;
  if (typeof fromData === "number") return fromData;
  return SUBCLASS_LEVEL[className.trim().toLowerCase()] ?? 3;
}

function hitDieFor(className: string): number {
  const fromData = officialClassData(className)?.hitDie;
  if (typeof fromData === "number") return fromData;
  return HIT_DICE[className.trim().toLowerCase()] ?? 8;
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
const PREPARED_CASTERS = new Set(["cleric", "druid", "paladin", "wizard"]);

/** Cantrips known by level for each cantrip-casting class (SRD). */
const CANTRIPS_KNOWN: Record<string, number[]> = {
  bard: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4],
  cleric: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5],
  druid: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4],
  sorcerer: [4, 4, 4, 5, 5, 5, 5, 5, 5, 6],
  warlock: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4],
  wizard: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5],
};

function cantripsKnownFor(key: string, level: number): number {
  const table = numberTable(officialClassData(key)?.cantripsKnown) ??
    CANTRIPS_KNOWN[key];
  if (!table) return 0;
  const lvl = Math.max(1, Math.min(20, level));
  const idx = Math.min(lvl, table.length) - 1;
  return table[idx] ?? 0;
}

/** Spells known by level for the "known" casters (SRD). */
const SPELLS_KNOWN: Record<string, number[]> = {
  bard: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
  sorcerer: [
    2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15,
  ],
  warlock: [
    2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15,
  ],
  ranger: [
    0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11,
  ],
};

function spellsKnownFor(key: string, level: number): number {
  const table = numberTable(officialClassData(key)?.spellsKnown) ??
    SPELLS_KNOWN[key];
  if (!table) return 0;
  const lvl = Math.max(1, Math.min(20, level));
  return table[Math.min(lvl, table.length) - 1] ?? 0;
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

export function computeSpellcasting(
  className: string,
  level: number,
  abilityModifiers: AbilityScores,
  profBonus: number,
): Spellcasting | null {
  const key = className.trim().toLowerCase();
  const casterType = casterTypeFor(className);
  if (casterType === "none") return null;
  const ability = spellcastingAbilityFor(className);
  if (!ability) return null;

  let slots: SpellSlot[];
  if (casterType === "full") slots = tableSlots(FULL_CASTER_SLOTS, level);
  else if (casterType === "half") slots = tableSlots(HALF_CASTER_SLOTS, level);
  else slots = pactSlots(level);

  const cantripsKnown = cantripsKnownFor(key, level);
  if (!slots.length && cantripsKnown === 0) return null;

  const abilityMod = abilityModifiers[ability];
  const dataPrepares = officialClassData(key)?.preparesSpells;
  const preparesSpells =
    typeof dataPrepares === "boolean"
      ? dataPrepares
      : PREPARED_CASTERS.has(key);
  const maxSpellLevel = slots.reduce((max, s) => Math.max(max, s.level), 0);

  let spellsKnown: number | null = null;
  let spellsPrepared: number | null = null;
  if (preparesSpells) {
    const factor = key === "paladin" ? Math.floor(level / 2) : level;
    spellsPrepared = Math.max(1, abilityMod + factor);
  } else {
    spellsKnown = spellsKnownFor(key, level);
  }

  return {
    ability,
    spellSaveDc: 8 + profBonus + abilityMod,
    spellAttackBonus: profBonus + abilityMod,
    slots,
    cantripsKnown,
    spellsKnown,
    spellsPrepared,
    maxSpellLevel,
    preparesSpells,
  };
}

/**
 * Maximum hit points for a class/level using the average-roll method
 * (max die at level 1, then the class's average per level above 1), plus the
 * CON modifier per level. Optionally accepts explicit per-level rolls (the
 * die value rolled for levels 2+) for the "rolled" method.
 */
export function computeMaxHp(
  className: string,
  level: number,
  conMod: number,
  rolls?: number[],
): number {
  const hitDie = hitDieFor(className);
  const lvl = Math.max(1, Math.min(20, level));
  const avgPerLevel = Math.floor(hitDie / 2) + 1;
  let hp = hitDie + conMod;
  for (let i = 2; i <= lvl; i++) {
    const rolled = rolls?.[i - 2];
    const gain = (rolled ?? avgPerLevel) + conMod;
    hp += Math.max(1, gain);
  }
  return Math.max(1, hp);
}

const ABILITY_ABBR: Record<AbilityKey, string> = {
  strength: "STR",
  dexterity: "DEX",
  constitution: "CON",
  intelligence: "INT",
  wisdom: "WIS",
  charisma: "CHA",
};

function formatDamage(base: string | null, mod: number): string | null {
  if (!base) return null;
  if (mod === 0) return base;
  return `${base} ${mod > 0 ? "+" : "-"} ${Math.abs(mod)}`;
}

export function computeAttackBonuses(
  abilityModifiers: AbilityScores,
  profBonus: number,
  items: EquippedItem[],
): AttackBonus[] {
  const weapons = items.filter(
    (i) => i.equipped && i.itemType === "weapon",
  );
  return weapons.map((w) => {
    const props = w.properties.map((p) => p.toLowerCase());
    const isRanged = props.some(
      (p) => p.includes("ammunition") || p.startsWith("range"),
    );
    const isFinesse = props.some((p) => p.includes("finesse"));
    let ability: AbilityKey;
    if (isRanged) ability = "dexterity";
    else if (isFinesse)
      ability =
        abilityModifiers.dexterity > abilityModifiers.strength
          ? "dexterity"
          : "strength";
    else ability = "strength";
    const mod = abilityModifiers[ability];
    return {
      name: w.name,
      ability: ABILITY_ABBR[ability],
      attackBonus: mod + profBonus,
      damage: formatDamage(w.damage, mod),
      damageType: w.damageType,
    };
  });
}

const ABILITY_LABELS: Record<AbilityKey, string> = {
  strength: "Strength",
  dexterity: "Dexterity",
  constitution: "Constitution",
  intelligence: "Intelligence",
  wisdom: "Wisdom",
  charisma: "Charisma",
};

const ABILITY_KEYS: AbilityKey[] = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonus(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

export function computeArmorClass(
  dexMod: number,
  items: EquippedItem[],
): number {
  const equipped = items.filter((i) => i.equipped);
  const armor = equipped.find(
    (i) => i.itemType === "armor" && i.armorClass != null,
  );

  let base: number;
  if (armor && armor.armorClass != null) {
    const dexContribution =
      armor.maxDexBonus != null ? Math.min(dexMod, armor.maxDexBonus) : dexMod;
    base = armor.armorClass + dexContribution;
  } else {
    base = 10 + dexMod;
  }

  const bonuses = equipped
    .filter((i) => i.itemType !== "armor")
    .reduce((sum, i) => sum + (i.armorClassBonus ?? 0), 0);

  return base + bonuses;
}

export function computeDerived(
  scores: AbilityScores,
  level: number,
  skillProficiencies: string[],
  savingThrowProficiencies: string[],
  items: EquippedItem[],
  className: string,
): DerivedStats {
  const profBonus = proficiencyBonus(level);

  const abilityModifiers: AbilityScores = {
    strength: abilityModifier(scores.strength),
    dexterity: abilityModifier(scores.dexterity),
    constitution: abilityModifier(scores.constitution),
    intelligence: abilityModifier(scores.intelligence),
    wisdom: abilityModifier(scores.wisdom),
    charisma: abilityModifier(scores.charisma),
  };

  const profSkills = new Set(
    skillProficiencies.map((s) => s.trim().toLowerCase()),
  );
  const profSaves = new Set(
    savingThrowProficiencies.map((s) => s.trim().toLowerCase()),
  );

  const savingThrows: NamedModifier[] = ABILITY_KEYS.map((key) => {
    const proficient =
      profSaves.has(key) || profSaves.has(ABILITY_LABELS[key].toLowerCase());
    return {
      name: ABILITY_LABELS[key],
      ability: key,
      proficient,
      modifier: abilityModifiers[key] + (proficient ? profBonus : 0),
    };
  });

  const skills: NamedModifier[] = SKILLS.map((skill) => {
    const proficient =
      profSkills.has(skill.name.toLowerCase()) || profSkills.has(skill.id);
    return {
      name: skill.name,
      ability: skill.ability,
      proficient,
      modifier: abilityModifiers[skill.ability] + (proficient ? profBonus : 0),
    };
  });

  const perception = skills.find((s) => s.name === "Perception");
  const passivePerception = 10 + (perception?.modifier ?? abilityModifiers.wisdom);

  return {
    proficiencyBonus: profBonus,
    armorClass: computeArmorClass(abilityModifiers.dexterity, items),
    initiative: abilityModifiers.dexterity,
    passivePerception,
    abilityModifiers,
    savingThrows,
    skills,
    attackBonuses: computeAttackBonuses(abilityModifiers, profBonus, items),
    spellcasting: computeSpellcasting(
      className,
      level,
      abilityModifiers,
      profBonus,
    ),
  };
}

export class DiceNotationError extends Error {}

const DICE_PATTERN = /^(\d*)d(\d+)(?:(kh|kl)(\d+))?([+-]\d+)?$/i;
const ALLOWED_SIDES = new Set([4, 6, 8, 10, 12, 20, 100]);

export function rollDice(rawNotation: string, label?: string): StoredRollResult {
  const notation = rawNotation.replace(/\s+/g, "").toLowerCase();
  const match = DICE_PATTERN.exec(notation);
  if (!match) {
    throw new DiceNotationError(`Invalid dice notation: "${rawNotation}"`);
  }

  const count = match[1] === "" ? 1 : parseInt(match[1], 10);
  const sides = parseInt(match[2], 10);
  const keepMode = match[3] as "kh" | "kl" | undefined;
  const keepCount = match[4] ? parseInt(match[4], 10) : undefined;
  const modifier = match[5] ? parseInt(match[5], 10) : 0;

  if (count < 1 || count > 100) {
    throw new DiceNotationError("Dice count must be between 1 and 100.");
  }
  if (!ALLOWED_SIDES.has(sides)) {
    throw new DiceNotationError(
      "Dice sides must be one of 4, 6, 8, 10, 12, 20, 100.",
    );
  }

  const rolled: StoredDieRoll[] = Array.from({ length: count }, () => ({
    sides,
    value: 1 + Math.floor(Math.random() * sides),
  }));

  let kept = rolled;
  if (keepMode && keepCount != null && keepCount < count) {
    const sorted = [...rolled].sort((a, b) =>
      keepMode === "kh" ? b.value - a.value : a.value - b.value,
    );
    kept = sorted.slice(0, keepCount);
  }

  const total = kept.reduce((sum, d) => sum + d.value, 0) + modifier;

  return {
    notation,
    label: label?.trim() ? label.trim() : null,
    total,
    modifier,
    dice: rolled,
  };
}

export function generateInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}
