import { SKILLS, type AbilityKey } from "./referenceData";
import {
  casterTypeFor,
  subclassLevelFor,
  computeSpellcasting,
  abilityModifier,
  asiLevels,
} from "./rules";
import {
  resolveRaceRef,
  resolveClassRef,
  resolveBackgroundRef,
  type ContentPools,
} from "./content";
import { getOfficialEntries, type CompendiumEntry } from "./srd";

/**
 * Extra (homebrew) compendium entries to validate against, in addition to the
 * SRD and bundled Original content. The builder offers Official + the user's
 * homebrew, so validation must accept the same pool or it would reject legal
 * choices. Race/class/background pools double as {@link ContentPools} for the
 * shared resolvers.
 */
export type EntryPools = Partial<
  Record<
    | "races"
    | "subraces"
    | "classes"
    | "subclasses"
    | "backgrounds"
    | "spells"
    | "feats",
    CompendiumEntry[]
  >
>;

function mergedEntries(
  category: "subraces" | "subclasses" | "spells" | "feats",
  pools: EntryPools | undefined,
): CompendiumEntry[] {
  return [...getOfficialEntries(category), ...(pools?.[category] ?? [])];
}

export type AbilityScoreMethod =
  | "standard-array"
  | "point-buy"
  | "manual"
  | "rolled";

export type CharacterBuild = {
  race: string;
  subrace?: string | null;
  className: string;
  subclass?: string | null;
  background: string;
  level: number;
  abilityScoreMethod?: string | null;
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
  skillProficiencies: string[];
  savingThrowProficiencies: string[];
  feats?: string[];
  cantrips?: string[];
  spells?: string[];
};

export type ValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};

const ABILITY_KEYS: AbilityKey[] = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];

const ABBR_TO_ABILITY: Record<string, AbilityKey> = {
  str: "strength",
  dex: "dexterity",
  con: "constitution",
  int: "intelligence",
  wis: "wisdom",
  cha: "charisma",
};

const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
const POINT_BUY_COST: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};
const POINT_BUY_BUDGET = 27;

function normalizeAbility(value: string): AbilityKey | null {
  const v = value.trim().toLowerCase();
  if ((ABILITY_KEYS as string[]).includes(v)) return v as AbilityKey;
  return ABBR_TO_ABILITY[v] ?? null;
}

/** Sum of racial + subrace ability score increases keyed by ability. */
function racialBonuses(
  race: string,
  subrace: string | null | undefined,
  pools?: EntryPools,
): Record<AbilityKey, number> {
  const totals: Record<AbilityKey, number> = {
    strength: 0,
    dexterity: 0,
    constitution: 0,
    intelligence: 0,
    wisdom: 0,
    charisma: 0,
  };
  const raceRef = resolveRaceRef(race, pools);
  for (const inc of raceRef?.abilityScoreIncreases ?? []) {
    const key = normalizeAbility(inc.ability);
    if (key) totals[key] += inc.bonus;
  }
  if (subrace) {
    const entry = mergedEntries("subraces", pools).find(
      (e) => e.name.toLowerCase() === subrace.trim().toLowerCase(),
    );
    const bonuses = (entry?.data?.abilityBonuses ?? []) as Array<{
      ability?: string;
      bonus?: number;
    }>;
    for (const b of bonuses) {
      const key = b.ability ? normalizeAbility(b.ability) : null;
      if (key && typeof b.bonus === "number") totals[key] += b.bonus;
    }
  }
  return totals;
}

function validateAbilityScores(
  build: CharacterBuild,
  errors: string[],
  warnings: string[],
  pools?: EntryPools,
): void {
  const finals: Record<AbilityKey, number> = {
    strength: build.strength,
    dexterity: build.dexterity,
    constitution: build.constitution,
    intelligence: build.intelligence,
    wisdom: build.wisdom,
    charisma: build.charisma,
  };

  for (const key of ABILITY_KEYS) {
    if (finals[key] < 1 || finals[key] > 20) {
      errors.push(`${key} must be between 1 and 20 (got ${finals[key]}).`);
    }
  }

  const method = build.abilityScoreMethod;
  if (method !== "standard-array" && method !== "point-buy") return;

  const bonuses = racialBonuses(build.race, build.subrace, pools);
  const base = ABILITY_KEYS.map((k) => finals[k] - bonuses[k]);

  if (base.some((b) => b < 8 || b > 15)) {
    warnings.push(
      "Could not verify ability score method: reconstructed base scores fall outside the 8-15 range (custom racial bonuses?).",
    );
    return;
  }

  if (method === "standard-array") {
    const sorted = [...base].sort((a, b) => b - a);
    const expected = [...STANDARD_ARRAY];
    if (sorted.join(",") !== expected.join(",")) {
      errors.push(
        `Standard array requires base scores ${STANDARD_ARRAY.join(", ")} before racial bonuses.`,
      );
    }
  } else if (method === "point-buy") {
    const total = base.reduce((sum, b) => sum + (POINT_BUY_COST[b] ?? 99), 0);
    if (total > POINT_BUY_BUDGET) {
      errors.push(
        `Point-buy exceeds the ${POINT_BUY_BUDGET}-point budget (spent ${total}).`,
      );
    }
  }
}

function validateSkills(
  build: CharacterBuild,
  errors: string[],
  pools?: EntryPools,
): void {
  const classRef = resolveClassRef(build.className, pools);
  const backgroundRef = resolveBackgroundRef(build.background, pools);
  if (!classRef) {
    errors.push(`Unknown class "${build.className}".`);
    return;
  }
  const validSkillNames = new Set(SKILLS.map((s) => s.name.toLowerCase()));
  for (const skill of build.skillProficiencies) {
    if (!validSkillNames.has(skill.trim().toLowerCase())) {
      errors.push(`Unknown skill proficiency "${skill}".`);
    }
  }

  const backgroundSkills = new Set(
    (backgroundRef?.skillProficiencies ?? []).map((s) => s.toLowerCase()),
  );
  const classSkillOptions = new Set(
    classRef.skillChoices.map((s) => s.toLowerCase()),
  );
  // Skills chosen beyond the background grants must come from the class list.
  const chosenFromClass = build.skillProficiencies.filter(
    (s) => !backgroundSkills.has(s.trim().toLowerCase()),
  );
  for (const skill of chosenFromClass) {
    if (!classSkillOptions.has(skill.trim().toLowerCase())) {
      errors.push(
        `Skill "${skill}" is not available to a ${classRef.name} or the ${backgroundRef?.name ?? "selected"} background.`,
      );
    }
  }
  if (chosenFromClass.length !== classRef.skillChoiceCount) {
    errors.push(
      `A ${classRef.name} must choose exactly ${classRef.skillChoiceCount} class skill(s) (chose ${chosenFromClass.length}).`,
    );
  }
}

function validateSubclass(
  build: CharacterBuild,
  errors: string[],
  pools?: EntryPools,
): void {
  if (!build.subclass) return;
  const key = build.className.trim().toLowerCase();
  const requiredLevel = subclassLevelFor(build.className);
  if (build.level < requiredLevel) {
    errors.push(
      `A ${build.className} chooses a subclass at level ${requiredLevel} (currently level ${build.level}).`,
    );
  }
  const entry = mergedEntries("subclasses", pools).find(
    (e) => e.name.toLowerCase() === build.subclass?.trim().toLowerCase(),
  );
  if (!entry) {
    errors.push(`Unknown subclass "${build.subclass}".`);
    return;
  }
  const classes = (entry.classes ?? []).map((c) => c.toLowerCase());
  const parent =
    typeof entry.data?.class === "string"
      ? (entry.data.class as string).toLowerCase()
      : null;
  // Only fail when the entry declares a parent class and it doesn't match;
  // entries with no declared class are treated as class-agnostic.
  if ((classes.length || parent) && !classes.includes(key) && parent !== key) {
    errors.push(
      `Subclass "${build.subclass}" does not belong to the ${build.className} class.`,
    );
  }
}

/**
 * Subrace must be a known SRD/homebrew subrace whose parent race matches the
 * selected race. Unknown subraces are rejected outright.
 */
function validateSubrace(
  build: CharacterBuild,
  errors: string[],
  pools?: EntryPools,
): void {
  if (!build.subrace) return;
  const entry = mergedEntries("subraces", pools).find(
    (e) => e.name.toLowerCase() === build.subrace?.trim().toLowerCase(),
  );
  if (!entry) {
    errors.push(`Unknown subrace "${build.subrace}".`);
    return;
  }
  const parent =
    typeof entry.data?.race === "string"
      ? (entry.data.race as string).toLowerCase()
      : null;
  if (parent && parent !== build.race.trim().toLowerCase()) {
    errors.push(
      `Subrace "${build.subrace}" belongs to the ${entry.data?.race} race, not ${build.race}.`,
    );
  }
}

function validateSpells(
  build: CharacterBuild,
  errors: string[],
  pools?: EntryPools,
): void {
  const cantrips = build.cantrips ?? [];
  const spells = build.spells ?? [];
  // Note: do NOT early-return on empty lists. A caster with zero selections must
  // still fail exact-count enforcement below; only non-casters legitimately have
  // empty lists (handled by the "cannot cast spells" branch).

  const abilityMods = {
    strength: abilityModifier(build.strength),
    dexterity: abilityModifier(build.dexterity),
    constitution: abilityModifier(build.constitution),
    intelligence: abilityModifier(build.intelligence),
    wisdom: abilityModifier(build.wisdom),
    charisma: abilityModifier(build.charisma),
  };
  const profBonus = 2 + Math.floor((Math.max(1, build.level) - 1) / 4);
  const sc = computeSpellcasting(
    build.className,
    build.level,
    abilityMods,
    profBonus,
  );

  if (casterTypeFor(build.className) === "none" || !sc) {
    if (cantrips.length || spells.length) {
      errors.push(`A ${build.className} cannot cast spells.`);
    }
    return;
  }

  const allSpells = mergedEntries("spells", pools);
  const byName = new Map(allSpells.map((s) => [s.name.toLowerCase(), s]));
  const classKey = build.className.trim().toLowerCase();

  const checkSpell = (name: string, expectCantrip: boolean) => {
    const entry = byName.get(name.trim().toLowerCase());
    if (!entry) {
      errors.push(`Unknown spell "${name}".`);
      return;
    }
    const isCantrip = (entry.level ?? 0) === 0;
    if (expectCantrip !== isCantrip) {
      errors.push(
        expectCantrip
          ? `"${name}" is not a cantrip.`
          : `"${name}" is a cantrip, not a leveled spell.`,
      );
      return;
    }
    const classes = (entry.classes ?? []).map((c) => c.toLowerCase());
    if (classes.length && !classes.includes(classKey)) {
      errors.push(`"${name}" is not on the ${build.className} spell list.`);
    }
    if (!expectCantrip && (entry.level ?? 0) > sc.maxSpellLevel) {
      errors.push(
        `"${name}" is level ${entry.level}, above the highest slot available (level ${sc.maxSpellLevel}).`,
      );
    }
  };

  for (const c of cantrips) checkSpell(c, true);
  for (const s of spells) checkSpell(s, false);

  // Cantrips known is a fixed number for every caster at a given level.
  if (cantrips.length !== sc.cantripsKnown) {
    errors.push(
      `A level ${build.level} ${build.className} knows exactly ${sc.cantripsKnown} cantrip(s) (chose ${cantrips.length}).`,
    );
  }
  if (sc.preparesSpells) {
    // Prepared casters may prepare up to (not necessarily all of) their limit.
    const limit = sc.spellsPrepared ?? 0;
    if (spells.length > limit) {
      errors.push(
        `Too many spells prepared: ${spells.length} chosen, limit ${limit}.`,
      );
    }
  } else if (sc.spellsKnown != null && spells.length !== sc.spellsKnown) {
    // Fixed-known casters know an exact number of spells at a given level.
    errors.push(
      `A level ${build.level} ${build.className} knows exactly ${sc.spellsKnown} spell(s) (chose ${spells.length}).`,
    );
  }
}

/**
 * Saving throw proficiencies are granted by the class and are not a free choice.
 * Enforce that the stored set matches exactly the class's fixed saves so a
 * client cannot inject extra proficiencies to inflate derived saving throws.
 */
function validateSavingThrows(
  build: CharacterBuild,
  errors: string[],
  pools?: EntryPools,
): void {
  const classRef = resolveClassRef(build.className, pools);
  if (!classRef) return;
  const expected = new Set(
    classRef.savingThrowProficiencies.map((s) => s.trim().toLowerCase()),
  );
  const got = new Set(
    build.savingThrowProficiencies.map((s) => s.trim().toLowerCase()),
  );
  // Require exact set equality in both directions: no extras, none missing.
  const extras = [...got].filter((s) => !expected.has(s));
  const missing = [...expected].filter((s) => !got.has(s));
  if (extras.length || missing.length) {
    errors.push(
      `A ${classRef.name} has saving throw proficiency in exactly ${classRef.savingThrowProficiencies.join(", ")}.`,
    );
  }
}

/**
 * Feats are gained in place of an Ability Score Improvement, so the number of
 * feats cannot exceed the ASI opportunities a single-class character has at the
 * current level, and each feat must be a known SRD or homebrew feat.
 */
function validateFeats(
  build: CharacterBuild,
  errors: string[],
  pools?: EntryPools,
): void {
  const feats = build.feats ?? [];
  if (!feats.length) return;
  const knownFeats = new Set(
    mergedEntries("feats", pools).map((f) => f.name.trim().toLowerCase()),
  );
  for (const feat of feats) {
    if (!knownFeats.has(feat.trim().toLowerCase())) {
      errors.push(`Unknown feat "${feat}".`);
    }
  }
  const asiOpportunities = asiLevels(build.className).filter(
    (lvl) => lvl <= build.level,
  ).length;
  if (feats.length > asiOpportunities) {
    errors.push(
      `Too many feats: ${feats.length} chosen, but a level ${build.level} ${build.className} has only ${asiOpportunities} ability score improvement(s) available.`,
    );
  }
}

/**
 * Authoritative server-side validation of a character build against SRD rules.
 * The client mirrors these checks for live UX, but this is the source of truth
 * enforced on create. `pools` supplies the user's homebrew entries so legal
 * homebrew choices (the builder offers SRD + homebrew) are not rejected.
 */
export function validateBuild(
  build: CharacterBuild,
  pools?: EntryPools,
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!resolveRaceRef(build.race, pools)) {
    errors.push(`Unknown race "${build.race}".`);
  }
  if (!resolveBackgroundRef(build.background, pools)) {
    errors.push(`Unknown background "${build.background}".`);
  }
  if (build.level < 1 || build.level > 20) {
    errors.push(`Level must be between 1 and 20 (got ${build.level}).`);
  }

  validateAbilityScores(build, errors, warnings, pools);
  validateSkills(build, errors, pools);
  validateSavingThrows(build, errors, pools);
  validateSubrace(build, errors, pools);
  validateSubclass(build, errors, pools);
  validateSpells(build, errors, pools);
  validateFeats(build, errors, pools);

  return { valid: errors.length === 0, errors, warnings };
}
