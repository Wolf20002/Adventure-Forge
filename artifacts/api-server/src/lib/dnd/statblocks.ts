import { getSrdEntries } from "./srd/index";
import type { EncounterLoot, GeneratedEncounter } from "../ai/gm";

export type StatBlockAction = {
  name: string;
  desc: string;
};

export type StatBlockSavingThrow = {
  ability: string;
  value: number;
};

export type MonsterAbilityScores = {
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
};

export type MonsterStatBlock = {
  size: string;
  type: string;
  armorClass: number;
  armorType: string;
  hitPoints: number;
  hitDice: string;
  speed: string;
  abilityScores: MonsterAbilityScores;
  savingThrows: StatBlockSavingThrow[];
  challengeRating: string;
  proficiencyBonus: number;
  xp: number;
  specialAbilities: StatBlockAction[];
  actions: StatBlockAction[];
};

const ABILITY_LABELS: Record<string, string> = {
  STR: "Strength",
  DEX: "Dexterity",
  CON: "Constitution",
  INT: "Intelligence",
  WIS: "Wisdom",
  CHA: "Charisma",
};

let monsterIndex: Map<string, MonsterStatBlock> | null = null;

function formatCr(cr: unknown): string {
  if (typeof cr === "number") {
    if (cr === 0.125) return "1/8";
    if (cr === 0.25) return "1/4";
    if (cr === 0.5) return "1/2";
    return String(cr);
  }
  return cr == null ? "0" : String(cr);
}

function asActions(value: unknown): StatBlockAction[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((a) => {
      const obj = a as Record<string, unknown>;
      return {
        name: typeof obj.name === "string" ? obj.name : "",
        desc: typeof obj.desc === "string" ? obj.desc : "",
      };
    })
    .filter((a) => a.name || a.desc);
}

function buildStatBlock(data: Record<string, unknown>): MonsterStatBlock {
  const acList = Array.isArray(data.armorClass)
    ? (data.armorClass as Record<string, unknown>[])
    : [];
  const ac = acList[0] ?? {};
  const speedObj =
    data.speed && typeof data.speed === "object"
      ? (data.speed as Record<string, string>)
      : {};
  const speed = Object.entries(speedObj)
    .map(([mode, dist]) => (mode === "walk" ? dist : `${mode} ${dist}`))
    .join(", ");
  const proficiencies = Array.isArray(data.proficiencies)
    ? (data.proficiencies as Record<string, unknown>[])
    : [];
  const savingThrows: StatBlockSavingThrow[] = proficiencies
    .filter(
      (p) => typeof p.name === "string" && p.name.startsWith("Saving Throw:"),
    )
    .map((p) => {
      const abbr = (p.name as string).replace("Saving Throw:", "").trim();
      return {
        ability: ABILITY_LABELS[abbr] ?? abbr,
        value: typeof p.value === "number" ? p.value : 0,
      };
    });
  const scores = (data.abilityScores ?? {}) as Record<string, number>;
  return {
    size: typeof data.size === "string" ? data.size : "",
    type: typeof data.type === "string" ? data.type : "",
    armorClass: typeof ac.value === "number" ? (ac.value as number) : 0,
    armorType: typeof ac.type === "string" ? (ac.type as string) : "",
    hitPoints: typeof data.hitPoints === "number" ? data.hitPoints : 0,
    hitDice: typeof data.hitDice === "string" ? data.hitDice : "",
    speed,
    abilityScores: {
      strength: scores.strength ?? 10,
      dexterity: scores.dexterity ?? 10,
      constitution: scores.constitution ?? 10,
      intelligence: scores.intelligence ?? 10,
      wisdom: scores.wisdom ?? 10,
      charisma: scores.charisma ?? 10,
    },
    savingThrows,
    challengeRating: formatCr(data.challengeRating),
    proficiencyBonus:
      typeof data.proficiencyBonus === "number" ? data.proficiencyBonus : 0,
    xp: typeof data.xp === "number" ? data.xp : 0,
    specialAbilities: asActions(data.specialAbilities),
    actions: asActions(data.actions),
  };
}

function getMonsterIndex(): Map<string, MonsterStatBlock> {
  if (monsterIndex) return monsterIndex;
  const index = new Map<string, MonsterStatBlock>();
  for (const entry of getSrdEntries("monsters")) {
    const data = entry.data as Record<string, unknown>;
    index.set(entry.name.trim().toLowerCase(), buildStatBlock(data));
  }
  monsterIndex = index;
  return index;
}

/**
 * Finds a monster's full stat block by name (case-insensitive). Tries an exact
 * match, then a singular form (stripping a trailing "s"). Returns null when no
 * SRD monster matches so callers can render a "no stat block" marker instead of
 * failing.
 */
export function findMonsterStatBlock(name: string): MonsterStatBlock | null {
  const index = getMonsterIndex();
  const key = name.trim().toLowerCase();
  const direct = index.get(key);
  if (direct) return direct;
  if (key.endsWith("s")) {
    const singular = index.get(key.slice(0, -1));
    if (singular) return singular;
  }
  return null;
}

/** Attaches a re-derived SRD stat block (or null) to each encounter monster. */
export function attachStatBlocks<
  T extends { name: string; challengeRating: string; count: number },
>(monsters: T[]): (T & { statBlock: MonsterStatBlock | null })[] {
  return monsters.map((m) => ({
    ...m,
    statBlock: findMonsterStatBlock(m.name),
  }));
}

export const EMPTY_ENCOUNTER_LOOT: EncounterLoot = {
  coins: "",
  items: [],
  magicItem: null,
};

/** Normalizes a possibly-missing loot payload to the full EncounterLoot shape. */
export function normalizeLoot(loot: EncounterLoot | null | undefined): EncounterLoot {
  if (!loot) return { ...EMPTY_ENCOUNTER_LOOT };
  return {
    coins: typeof loot.coins === "string" ? loot.coins : "",
    items: Array.isArray(loot.items) ? loot.items : [],
    magicItem: loot.magicItem ?? null,
  };
}

/**
 * Enriches a freshly generated encounter with re-derived SRD stat blocks and a
 * normalized loot section, ready to be validated against the API schema.
 */
export function enrichEncounter(encounter: GeneratedEncounter) {
  return {
    ...encounter,
    monsters: attachStatBlocks(encounter.monsters),
    loot: normalizeLoot(encounter.loot),
  };
}
