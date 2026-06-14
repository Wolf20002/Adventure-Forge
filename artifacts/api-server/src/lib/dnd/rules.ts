import type { StoredRollResult, StoredDieRoll } from "@workspace/db";
import { SKILLS, type AbilityKey } from "./referenceData";

export type AbilityScores = {
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
};

export type EquippedItem = {
  itemType: string;
  equipped: boolean;
  armorClass: number | null;
  armorClassBonus: number | null;
  maxDexBonus: number | null;
};

export type NamedModifier = {
  name: string;
  modifier: number;
  proficient: boolean;
  ability: string | null;
};

export type DerivedStats = {
  proficiencyBonus: number;
  armorClass: number;
  initiative: number;
  passivePerception: number;
  abilityModifiers: AbilityScores;
  savingThrows: NamedModifier[];
  skills: NamedModifier[];
};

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
