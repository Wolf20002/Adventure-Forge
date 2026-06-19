import { generateJson } from "./index";
import type {
  NpcAbilityScores,
  NpcDisposition,
  RecapContent,
  SettlementStatistics,
  SettlementNpc,
  SettlementLocation,
} from "@workspace/db";

export type GeneratedNpc = {
  name: string;
  race: string;
  role: string;
  challengeRating: string;
  abilityScores: NpcAbilityScores;
  inventory: string[];
  personality: string;
  background: string;
  wares: { item: string; price: string }[];
  services: { service: string; cost: string }[];
  disposition: NpcDisposition;
};

export type GeneratedRecap = {
  title: string;
  content: RecapContent;
};

export type EncounterMonster = {
  name: string;
  challengeRating: string;
  count: number;
  artUrl?: string;
};

export type EncounterLootItem = {
  name: string;
  quantity: number;
  value: string;
};

export type EncounterLoot = {
  coins: string;
  items: EncounterLootItem[];
  magicItem: string | null;
};

export type GeneratedEncounter = {
  name: string;
  monsters: EncounterMonster[];
  tactics: string;
  flavor: string;
  xpReward: number;
  loot: EncounterLoot;
};

export type GeneratedHook = {
  title: string;
  premise: string;
  keyNpcs: string[];
  consequence: string;
};

const NPC_SYSTEM = `You are a Dungeons & Dragons 5th Edition game master assistant. Generate a single non-player character. Respond ONLY with a JSON object of the exact shape:
{"name":string,"race":string,"role":string,"challengeRating":string,"abilityScores":{"strength":number,"dexterity":number,"constitution":number,"intelligence":number,"wisdom":number,"charisma":number},"inventory":string[],"personality":string,"background":string,"wares":[{"item":string,"price":string}],"services":[{"service":string,"cost":string}],"disposition":"ally"|"enemy"|"neutral"}
Ability scores are integers 1-20. challengeRating is a 5E CR string such as "0", "1/4", "2". role is the NPC occupation or class. inventory is 3-6 short item names (the NPC's personal possessions). personality is 1-2 sentences. background is a single paragraph.
disposition is the NPC's likely stance toward a typical adventuring party, inferred from their nature: "enemy" for hostile, criminal, or monstrous types (bandits, cultists, assassins, hostile beasts); "ally" for helpful, friendly, or service-oriented types (shopkeepers, healers, sympathetic townsfolk, patrons); "neutral" when the NPC is ambiguous, indifferent, or could go either way.
wares is the goods this NPC sells to customers; services is the paid services they offer. Fill them ONLY when the NPC is a vendor or service provider, with entries appropriate to their role and location: a tavern keeper sells drinks/meals and offers a room for the night; a blacksmith sells weapons/armor and offers repairs; a healer offers healing/cures. Each price and cost is a realistic 5E coin value such as "5 sp", "2 gp", or "50 gp". If the NPC is not a merchant or service provider (e.g. a wandering hermit, a guard, a noble), return empty arrays for both wares and services rather than inventing any. Do not use emoji.`;

/**
 * Optional pool of campaign content (Official originals + shared homebrew) that
 * generation may draw on. Only supplied when the caller opted into homebrew; an
 * undefined pool leaves prompts — and therefore output — unchanged.
 */
export type ContentPool = {
  races?: string[];
  classes?: string[];
};

function contentPoolNote(pool?: ContentPool): string {
  if (!pool) return "";
  const lines: string[] = [];
  if (pool.races?.length) {
    lines.push(`Available races to favor: ${pool.races.join(", ")}.`);
  }
  if (pool.classes?.length) {
    lines.push(`Available classes/roles to favor: ${pool.classes.join(", ")}.`);
  }
  if (!lines.length) return "";
  return (
    "\nDraw races and roles from the campaign's available content when they " +
    "suit the prompt (including homebrew/original options below); otherwise " +
    "use any fitting 5E option.\n" +
    lines.join("\n")
  );
}

export function generateNpc(
  prompt: string,
  context?: string,
  pool?: ContentPool,
) {
  const base = context
    ? `Prompt: ${prompt}\nContext: ${context}`
    : `Prompt: ${prompt}`;
  const user = base + contentPoolNote(pool);
  return generateJson<GeneratedNpc>(NPC_SYSTEM, user);
}

const RECAP_SYSTEM = `You are a Dungeons & Dragons session scribe. Read the chat log of a game session and produce a structured recap. Respond ONLY with a JSON object of the exact shape:
{"title":string,"content":{"events":string[],"decisions":string[],"npcs":string[],"loot":string[],"cliffhangers":string[]}}
Each array holds short bullet strings (omit nothing important, but keep each bullet concise). If a category has nothing, use an empty array. title is a short evocative name for the session. Do not use emoji.`;

export function generateRecap(chatLog: string) {
  const trimmed = chatLog.slice(-12000);
  return generateJson<GeneratedRecap>(
    RECAP_SYSTEM,
    `Session chat log:\n${trimmed}`,
  );
}

const ENCOUNTER_SYSTEM = `You are a Dungeons & Dragons 5th Edition encounter designer. Build a combat encounter scaled to the party. Respond ONLY with a JSON object of the exact shape:
{"name":string,"monsters":[{"name":string,"challengeRating":string,"count":number}],"tactics":string,"flavor":string,"xpReward":number,"loot":{"coins":string,"items":[{"name":string,"quantity":integer,"value":string}],"magicItem":string|null}}
Use real 5E SRD monsters appropriate to the terrain and difficulty; use the exact official SRD monster names (singular, e.g. "Goblin", "Brown Bear") so they can be matched to the compendium. challengeRating is a CR string. count is a positive integer. xpReward is the total adjusted XP. tactics is 1-2 sentences of how the monsters fight. flavor is 1-2 sentences of scene description.
loot is the treasure the party recovers after the fight, thematically appropriate to the monsters and scaled to the difficulty and party level:
- coins is a short string of the coin haul (e.g. "120 gp, 40 sp"); use "" if there is no coinage.
- items is 0-4 mundane (non-magical) items; each has a short name, a positive integer quantity, and a short value string (e.g. "5 gp", "negligible").
- magicItem is the name of a SINGLE real 5E SRD magic item appropriate to the difficulty (more likely on hard/deadly encounters), or null when no magic item is dropped. Use exact SRD magic-item names.
Do not use emoji.`;

export function generateEncounter(input: {
  partyLevel: number;
  partySize: number;
  terrain: string;
  difficulty: string;
}) {
  return generateJson<GeneratedEncounter>(
    ENCOUNTER_SYSTEM,
    `Average party level: ${input.partyLevel}\nParty size: ${input.partySize}\nTerrain: ${input.terrain}\nDifficulty: ${input.difficulty}`,
  );
}

const HOOKS_SYSTEM = `You are a Dungeons & Dragons adventure designer. Generate adventure hooks. Respond ONLY with a JSON object of the exact shape:
{"hooks":[{"title":string,"premise":string,"keyNpcs":string[],"consequence":string}]}
Produce between 3 and 5 hooks. premise is 1-2 sentences. keyNpcs is a short list of named NPCs involved. consequence is 1 sentence describing what happens if the hook is ignored or pursued. Do not use emoji.`;

export function generateHooks(theme: string, recentEvents?: string) {
  const user = recentEvents
    ? `Campaign theme: ${theme}\nRecent events: ${recentEvents}`
    : `Campaign theme: ${theme}`;
  return generateJson<{ hooks: GeneratedHook[] }>(HOOKS_SYSTEM, user);
}

export type GeneratedSettlement = {
  name: string;
  size: string;
  statistics: SettlementStatistics;
  npcs: SettlementNpc[];
  locations: SettlementLocation[];
  hooks: string[];
};

export const SETTLEMENT_SIZES = [
  "hamlet",
  "village",
  "town",
  "city",
  "metropolis",
] as const;

export type SettlementSize = (typeof SETTLEMENT_SIZES)[number];

const SETTLEMENT_SYSTEM = `You are a Dungeons & Dragons 5th Edition worldbuilding assistant. Generate a complete settlement scaled to the requested size. Respond ONLY with a JSON object of the exact shape:
{"name":string,"size":string,"statistics":{"population":string,"government":string,"economy":string,"defenses":string,"demographics":string,"notableFeature":string,"dangers":string},"npcs":[{"name":string,"race":string,"role":string,"description":string}],"locations":[{"name":string,"type":string,"description":string}],"hooks":string[]}
"size" must echo the requested size exactly (one of: hamlet, village, town, city, metropolis).
statistics fields: population is an approximate count with a short qualifier (e.g. "~80 (a frostbitten fishing hamlet)"); government describes the ruler or governing body and its complexity; economy lists the primary trades and goods; defenses describes the garrison, militia, or fortifications (or their absence); demographics gives the dominant races and makeup; notableFeature is one striking landmark or characteristic; dangers describes current tensions, threats, or intrigue.
Scale EVERYTHING to the size category:
- hamlet: population ~20-100, ~2 NPCs, ~2 locations, an informal leader (elder/headman), little to no organized defense, simple subsistence economy, "everyone knows everyone".
- village: population ~100-1,000, ~3 NPCs, ~3-4 locations, a reeve or council, a small militia.
- town: population ~1,000-6,000, ~4-5 NPCs, ~5 locations, a mayor/lord and guards, established guilds and trade.
- city: population ~6,000-25,000, ~6-7 NPCs, ~6-7 locations, formal government with officials and districts, a standing watch, multiple guilds and factions.
- metropolis: population ~25,000+, ~8 NPCs, ~8 locations, complex layered government and districts, professional guard, powerful guilds, organized crime and political intrigue. Never describe it as a place where "everyone knows everyone".
npcs are named figures with race, role, and a one-line description. locations are establishments and landmarks (taverns, temples, shops, guildhalls, districts) with a type and a one-line description. hooks is 2-4 short plot hooks rooted in this settlement, each one sentence. Use real 5E-flavored content appropriate to the size; do not give a hamlet a thieves' guild or many districts. Do not use emoji.`;

export function generateSettlement(
  input: {
    description: string;
    size: string;
  },
  pool?: ContentPool,
) {
  const user =
    `Size: ${input.size}\nDescription: ${input.description}` +
    contentPoolNote(pool);
  return generateJson<GeneratedSettlement>(SETTLEMENT_SYSTEM, user);
}

// --- Settlement location detail generator --------------------------------

export type GeneratedLocationDetail = {
  atmosphere: string;
  whoIsHere: string;
  pointsOfInterest: string[];
  secrets: string[];
};

const LOCATION_DETAIL_SYSTEM = `You are a Dungeons & Dragons 5th Edition worldbuilding assistant. Expand a single settlement location into a richer, ready-to-run write-up. Respond ONLY with a JSON object of the exact shape:
{"atmosphere":string,"whoIsHere":string,"pointsOfInterest":string[],"secrets":string[]}
atmosphere is 2-3 sentences of sensory detail (sights, sounds, smells, mood) that bring the place to life when read aloud. whoIsHere is 1-2 sentences describing the people typically found here (patrons, staff, guards, regulars) and the general vibe of the crowd. pointsOfInterest is 2-4 short entries, each naming a notable spot, object, or fixture inside the location and one detail about it. secrets is 1-3 short entries, each a hidden truth, rumor, or plot hook tied to this place that a DM could spring on the party. Keep everything consistent with the location's type and the settlement it belongs to. Do not use emoji.`;

export function generateLocationDetail(input: {
  name: string;
  type: string;
  description: string;
  context?: string;
}) {
  const lines = [
    `Location: ${input.name}`,
    `Type: ${input.type}`,
    `Description: ${input.description}`,
  ];
  if (input.context) lines.push(`Context: ${input.context}`);
  return generateJson<GeneratedLocationDetail>(
    LOCATION_DETAIL_SYSTEM,
    lines.join("\n"),
  );
}

// --- Treasure hoard generator --------------------------------------------

export type GeneratedTreasure = {
  name: string;
  tier: string;
  coins: { cp: number; sp: number; ep: number; gp: number; pp: number };
  gems: { name: string; value: string; quantity: number }[];
  artObjects: { name: string; value: string; quantity: number }[];
  magicItems: { name: string; rarity: string; description: string }[];
};

export const TREASURE_TIERS = ["0-4", "5-10", "11-16", "17+"] as const;
export type TreasureTier = (typeof TREASURE_TIERS)[number];

const TREASURE_SYSTEM = `You are a Dungeons & Dragons 5th Edition treasure designer. Generate a single treasure hoard scaled to the party's challenge-rating tier. Respond ONLY with a JSON object of the exact shape:
{"name":string,"tier":string,"coins":{"cp":integer,"sp":integer,"ep":integer,"gp":integer,"pp":integer},"gems":[{"name":string,"value":string,"quantity":integer}],"artObjects":[{"name":string,"value":string,"quantity":integer}],"magicItems":[{"name":string,"rarity":string,"description":string}]}
"tier" must echo the requested CR tier exactly (one of: 0-4, 5-10, 11-16, 17+).
name is a short evocative name for the hoard (e.g. "The Bandit King's Cache").
coins: each field is a non-negative integer count of that coin type (cp=copper, sp=silver, ep=electrum, gp=gold, pp=platinum). Use 0 for coin types that are absent. Scale the total value to the tier following DMG hoard guidelines: tier 0-4 is modest (hundreds of gp), 5-10 is substantial (low thousands), 11-16 is large (tens of thousands), 17+ is legendary (hundreds of thousands).
gems and artObjects: 0-5 entries each. value is a per-item gp string (e.g. "50 gp"); quantity is a positive integer. Higher tiers have more and more valuable gems/art.
magicItems: include 1 or more real 5E SRD magic items, using the EXACT official SRD magic-item names. rarity is the item's rarity (Common, Uncommon, Rare, Very Rare, or Legendary) appropriate to the tier — higher tiers yield rarer items. description is one short sentence summarizing the item. Never invent magic items that are not in the SRD.
Do not use emoji.`;

export function generateTreasure(input: {
  tier: string;
  partyLevel?: number;
  theme?: string;
}) {
  const parts = [`CR tier: ${input.tier}`];
  if (input.partyLevel != null) parts.push(`Party level: ${input.partyLevel}`);
  if (input.theme) parts.push(`Theme: ${input.theme}`);
  return generateJson<GeneratedTreasure>(TREASURE_SYSTEM, parts.join("\n"));
}

// --- Trap & hazard generator ---------------------------------------------

export type GeneratedTrap = {
  name: string;
  category: string;
  severity: string;
  trigger: string;
  effect: string;
  saveDcOrAttack: string;
  damage: string;
  detection: string;
  countermeasures: string;
  scaling: string;
};

export const TRAP_SEVERITIES = ["setback", "dangerous", "deadly"] as const;
export type TrapSeverity = (typeof TRAP_SEVERITIES)[number];

const TRAP_SYSTEM = `You are a Dungeons & Dragons 5th Edition trap and hazard designer. Generate a single trap or environmental hazard. Respond ONLY with a JSON object of the exact shape:
{"name":string,"category":string,"severity":string,"trigger":string,"effect":string,"saveDcOrAttack":string,"damage":string,"detection":string,"countermeasures":string,"scaling":string}
name is a short evocative name. category is the kind of danger (e.g. "mechanical trap", "magical trap", "natural hazard"). severity echoes the requested severity exactly (one of: setback, dangerous, deadly) and the lethality should match it.
trigger is what sets it off (1 sentence). effect is what happens when triggered (1-2 sentences).
saveDcOrAttack is the relevant save or attack, e.g. "DC 15 Dexterity saving throw" or "+8 to hit", scaled to severity. damage is the dice and type, e.g. "4d10 piercing", or "none" for a non-damaging trap.
detection is how it is spotted (the passive Perception or Investigation DC and what is noticed). countermeasures is how it is disarmed, avoided, or bypassed (1-2 sentences, including any relevant check and DC).
scaling is one sentence on how to make it weaker or stronger for different party levels.
Use realistic 5E DCs and damage for the severity. Do not use emoji.`;

export function generateTrap(input: {
  prompt: string;
  severity?: string;
  partyLevel?: number;
}) {
  const parts = [`Prompt: ${input.prompt}`];
  if (input.severity) parts.push(`Severity: ${input.severity}`);
  if (input.partyLevel != null) parts.push(`Party level: ${input.partyLevel}`);
  return generateJson<GeneratedTrap>(TRAP_SYSTEM, parts.join("\n"));
}

// --- Random table generator ----------------------------------------------

export type GeneratedTable = {
  name: string;
  tableType: string;
  region: string;
  dieSize: number;
  entries: { roll: string; result: string }[];
};

export const TABLE_TYPES = [
  "random-encounter",
  "travel-event",
  "weather",
] as const;
export type TableType = (typeof TABLE_TYPES)[number];

export const TABLE_DICE = [8, 12, 20] as const;

const TABLE_SYSTEM = `You are a Dungeons & Dragons 5th Edition game master assistant. Generate a single rollable random table for a region/terrain. Respond ONLY with a JSON object of the exact shape:
{"name":string,"tableType":string,"region":string,"dieSize":integer,"entries":[{"roll":string,"result":string}]}
name is a short evocative table title. tableType echoes the requested table type exactly (one of: random-encounter, travel-event, weather). region echoes the requested region/terrain.
dieSize echoes the requested die size (one of: 8, 12, 20). entries MUST contain exactly {DIE_SIZE} rows covering rolls 1 through {DIE_SIZE} with no gaps; each roll is the string number of that result (e.g. "1", "2", ... up to the die size). result is one concise, evocative, rollable line appropriate to the table type and region (a creature/encounter for random-encounter, a travel occurrence for travel-event, or weather conditions for weather). Keep each result to a single sentence or phrase.
Do not use emoji.`;

export function generateRandomTable(input: {
  region: string;
  tableType: string;
  dieSize: number;
}) {
  const system = TABLE_SYSTEM.replace(/\{DIE_SIZE\}/g, String(input.dieSize));
  return generateJson<GeneratedTable>(
    system,
    `Table type: ${input.tableType}\nRegion/terrain: ${input.region}\nDie size: ${input.dieSize}`,
  );
}

// --- Quest / adventure-arc generator -------------------------------------

export type GeneratedQuest = {
  title: string;
  hook: string;
  antagonist: string;
  stages: { title: string; objective: string; beats: string[] }[];
  rewards: string[];
};

const QUEST_SYSTEM = `You are a Dungeons & Dragons 5th Edition adventure designer. Generate a single multi-stage quest / adventure arc. Respond ONLY with a JSON object of the exact shape:
{"title":string,"hook":string,"antagonist":string,"stages":[{"title":string,"objective":string,"beats":string[]}],"rewards":string[]}
title is a short evocative name for the arc. hook is the opening hook that draws the party in (1-2 sentences). antagonist is the villain or opposing force driving the arc (name and 1-sentence description).
stages is 3-5 ordered acts; each has a short title, a one-sentence objective, and beats: 2-4 short key story beats for that stage. The stages must build toward a climactic confrontation with the antagonist.
rewards is 2-4 short strings describing what the party gains (treasure, allies, story payoffs), scaled to the party level if given.
Do not use emoji.`;

export function generateQuest(input: {
  premise: string;
  partyLevel?: number;
  tone?: string;
}) {
  const parts = [`Premise: ${input.premise}`];
  if (input.partyLevel != null) parts.push(`Party level: ${input.partyLevel}`);
  if (input.tone) parts.push(`Tone: ${input.tone}`);
  return generateJson<GeneratedQuest>(QUEST_SYSTEM, parts.join("\n"));
}

// --- Puzzle generator ----------------------------------------------------

export type GeneratedPuzzle = {
  name: string;
  puzzleType: string;
  difficulty: string;
  theme: string;
  setup: string;
  solution: string;
  hints: string[];
  skillChecks: { skill: string; dc: number; purpose: string }[];
  successOutcome: string;
  failureConsequence: string;
};

export const PUZZLE_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type PuzzleDifficulty = (typeof PUZZLE_DIFFICULTIES)[number];

export const PUZZLE_TYPES = [
  "riddle",
  "mechanical",
  "logic",
  "environmental",
  "magical",
] as const;
export type PuzzleType = (typeof PUZZLE_TYPES)[number];

const PUZZLE_SYSTEM = `You are a Dungeons & Dragons 5th Edition encounter designer specializing in puzzles. Generate a single ready-to-run puzzle. Respond ONLY with a JSON object of the exact shape:
{"name":string,"puzzleType":string,"difficulty":string,"theme":string,"setup":string,"solution":string,"hints":string[],"skillChecks":[{"skill":string,"dc":integer,"purpose":string}],"successOutcome":string,"failureConsequence":string}
name is a short evocative puzzle title. puzzleType echoes the requested puzzle type exactly (one of: riddle, mechanical, logic, environmental, magical). difficulty echoes the requested difficulty exactly (one of: easy, medium, hard) and the complexity and DCs should match it. theme echoes the requested theme/prompt.
setup is what the players see and experience when they encounter the puzzle (2-4 sentences). For a riddle, include the exact riddle text inside the setup. solution is the intended way to solve it (1-3 sentences), clear enough for the DM to adjudicate.
hints is 2-4 progressive hints the DM can dole out, from subtle nudge to near-giveaway. skillChecks is 1-3 relevant ability/skill checks; skill is the check name (e.g. "Intelligence (Investigation)", "Wisdom (Perception)"), dc is a realistic 5E DC scaled to difficulty (easy ~10-12, medium ~13-15, hard ~16-20), and purpose is what that check reveals or accomplishes (1 sentence).
successOutcome is what happens / what the party gains when the puzzle is solved (1-2 sentences). failureConsequence is what happens if the party fails, gives up, or triggers the wrong answer (1-2 sentences); it should be meaningful but not necessarily a dead end.
Do not use emoji.`;

export function generatePuzzle(input: {
  prompt: string;
  difficulty?: string;
  puzzleType?: string;
}) {
  const parts = [`Theme/prompt: ${input.prompt}`];
  if (input.difficulty) parts.push(`Difficulty: ${input.difficulty}`);
  if (input.puzzleType) parts.push(`Puzzle type: ${input.puzzleType}`);
  return generateJson<GeneratedPuzzle>(PUZZLE_SYSTEM, parts.join("\n"));
}

const BACKGROUND_SYSTEM = `You are a Dungeons & Dragons character writer. Write an evocative character backstory. Respond ONLY with a JSON object of the exact shape:
{"backstory":string,"name":string}
The backstory is 2-3 paragraphs separated by newlines. Match the requested tone. The character's name and gender, when provided, must be honored: use the exact name given throughout the backstory and write it consistently with the stated gender. If no name is provided, invent a fitting fantasy name for this character. Always return the character's full name in the "name" field (the provided name verbatim if one was given, otherwise the one you invented). Do not use emoji.`;

export function generateBackground(input: {
  race: string;
  className: string;
  personality: string;
  tone: string;
  name?: string;
  gender?: string;
}) {
  const lines = [
    `Race: ${input.race}`,
    `Class: ${input.className}`,
    `Personality: ${input.personality}`,
    `Tone: ${input.tone}`,
  ];
  if (input.name && input.name.trim()) {
    lines.push(`Name: ${input.name.trim()}`);
  } else {
    lines.push(`Name: (none provided — invent one)`);
  }
  if (input.gender && input.gender.trim()) {
    lines.push(`Gender: ${input.gender.trim()}`);
  }
  return generateJson<{ backstory: string; name: string }>(
    BACKGROUND_SYSTEM,
    lines.join("\n"),
  );
}

export function buildPortraitPrompt(description: string): string {
  return `A high quality fantasy character portrait for a Dungeons & Dragons character. ${description}. Painterly digital art, head and shoulders framing, dramatic lighting, neutral background. No text, no watermark, no border.`;
}

export type GeneratedMagicItem = {
  name: string;
  itemType: string;
  rarity: string;
  requiresAttunement: boolean;
  attunement: string;
  properties: string[];
  description: string;
};

const MAGIC_ITEM_SYSTEM = `You are a Dungeons & Dragons 5th Edition magic item designer. Design a single balanced magic item or weapon. Respond ONLY with a JSON object of the exact shape:
{"name":string,"itemType":string,"rarity":string,"requiresAttunement":boolean,"attunement":string,"properties":string[],"description":string}
itemType is the item category such as "Weapon (longsword)", "Wondrous item", "Armor (plate)", "Ring", "Wand", "Staff", or "Potion". rarity is one of "Common","Uncommon","Rare","Very Rare","Legendary","Artifact". requiresAttunement is true if the item needs attunement. attunement is a short phrase describing the attunement requirement (e.g. "requires attunement by a spellcaster") or an empty string when requiresAttunement is false. properties is 2-5 short mechanical bullet points stating the item's powers, bonuses, charges, or activated abilities with concrete 5E rules (dice, save DCs, ranges, recharge). description is a single evocative paragraph covering the item's appearance and lore. Balance the item to the requested rarity. Do not use emoji.`;

export function generateMagicItem(input: {
  description: string;
  rarity?: string;
  level?: number;
}) {
  const lines = [`Description: ${input.description}`];
  if (input.rarity) lines.push(`Desired rarity: ${input.rarity}`);
  if (typeof input.level === "number") {
    lines.push(`Intended party level: ${input.level}`);
  }
  return generateJson<GeneratedMagicItem>(MAGIC_ITEM_SYSTEM, lines.join("\n"));
}

export function buildTownImagePrompt(input: {
  name: string;
  size: string;
  notableFeature?: string;
  economy?: string;
  defenses?: string;
}): string {
  const details = [
    input.notableFeature ? `Notable feature: ${input.notableFeature}.` : "",
    input.economy ? `Economy: ${input.economy}.` : "",
    input.defenses ? `Defenses: ${input.defenses}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return `A scenic fantasy illustration of a Dungeons & Dragons settlement, the ${input.size} of "${input.name}", shown as an establishing landscape view from ground level or a gentle aerial perspective as travelers would see it on approach. ${details} Depict its buildings, streets, rooftops, and surrounding landscape with atmosphere and a sense of place. Painterly digital concept art, rich detail, natural cinematic lighting. This is a scenic location illustration, NOT a top-down battle map and NOT an overhead tactical grid view. No grid lines, no map markers, no tokens, no text, no labels, no watermark, no border.`;
}

// --- AI battle-map generator ---------------------------------------------

export type MapPlanRoom = {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type MapPlanMonsterGroup = {
  name: string;
  count: number;
  size: number;
  hp: number;
  difficulty: string;
  roomIndex: number;
  appearance: string;
};

export type MapPlanLootItem = {
  name: string;
  quantity: number;
  value: string;
};

export type MapPlanLoot = {
  label: string;
  roomIndex: number;
  items: MapPlanLootItem[];
};

export type GeneratedMapPlan = {
  name: string;
  environment: string;
  rooms: MapPlanRoom[];
  monsterGroups: MapPlanMonsterGroup[];
  lootCaches: MapPlanLoot[];
};

const MAP_PLAN_SYSTEM = `You are a Dungeons & Dragons 5th Edition battle-map designer. Given a description, party level, an environment, and a grid of COLS columns by ROWS rows, design a complete top-down battle map. Respond ONLY with a JSON object of the exact shape:
{"name":string,"environment":string,"rooms":[{"label":string,"x":integer,"y":integer,"w":integer,"h":integer}],"monsterGroups":[{"name":string,"count":integer,"size":integer,"hp":integer,"difficulty":string,"roomIndex":integer,"appearance":string}],"lootCaches":[{"label":string,"roomIndex":integer,"items":[{"name":string,"quantity":integer,"value":string}]}]}
Rules:
- All room coordinates are in GRID CELLS. x,y is the top-left corner; w,h are width/height in cells. Every room must fit fully inside the grid: 0 <= x, x+w <= COLS, 0 <= y, y+h <= ROWS. Rooms should be at least 3x3 cells and should not all overlap. Create between 3 and 7 rooms/areas with evocative labels (e.g. "Entrance Cave", "Goblin Warren").
- name is a short evocative map title. environment echoes the chosen environment.
- monsterGroups: use real 5E SRD monsters thematically appropriate to the description and environment, with totals scaled so the whole map is a fair challenge for the party level. count is a positive integer. size is the token size in cells (1 for Medium/Small, 2 for Large, 3 for Huge). hp is the average hit points of ONE monster of that group, scaled appropriately. difficulty is one of "easy","medium","hard","deadly" describing that group. roomIndex is the 0-based index into rooms where the group is placed. appearance is a short visual description for token art (e.g. "a snarling green goblin with a rusty scimitar").
- lootCaches: 1-3 caches. roomIndex is the 0-based index into rooms. items is 1-5 entries; quantity is a positive integer; value is a short gp/treasure string (e.g. "15 gp", "a topaz worth 50 gp").
- Do not use emoji.`;

export type MapPlanLocation = {
  name: string;
  type: string;
};

const MAP_PLAN_SETTLEMENT_RULE = `IMPORTANT: This battle map depicts a SPECIFIC, already-created settlement whose NOTABLE LOCATIONS are listed below. Lay out one labeled area per notable location, using each location's REAL NAME exactly as the room label (where it reads cleanly you may append its type in parentheses, e.g. "The Rusty Anchor (tavern)"). Do NOT invent generic building names — use the provided locations. Ground the overall layout and environment in the settlement description, notable feature, and defenses. Add connective areas (streets, a central square, a town gate, a well) only as needed to fill the grid. If there are more notable locations than comfortably fit, use a sensible subset that fits the grid rather than overcrowding it; if there are only a few, add connective areas so the map still fills out. You may create more than 7 rooms when needed to place the notable locations, but never overcrowd the grid.`;

export function generateMapPlan(input: {
  description: string;
  level: number;
  cols: number;
  rows: number;
  environment: string;
  locations?: MapPlanLocation[];
}) {
  const hasLocations = !!input.locations && input.locations.length > 0;
  let system = MAP_PLAN_SYSTEM.replace(/COLS/g, String(input.cols)).replace(
    /ROWS/g,
    String(input.rows),
  );
  if (hasLocations) {
    system = `${system}\n${MAP_PLAN_SETTLEMENT_RULE}`;
  }
  const locationsBlock = hasLocations
    ? `\nNotable locations (lay out one labeled area per location, using these real names):\n${input
        .locations!.map(
          (l) => `- ${l.name}${l.type ? ` (${l.type})` : ""}`,
        )
        .join("\n")}`
    : "";
  return generateJson<GeneratedMapPlan>(
    system,
    `Description: ${input.description}\nParty level: ${input.level}\nEnvironment: ${input.environment}\nGrid: ${input.cols} columns by ${input.rows} rows${locationsBlock}`,
  );
}

export function buildMapBackgroundPrompt(
  description: string,
  environment: string,
): string {
  return `A top-down overhead fantasy tabletop battle map for Dungeons & Dragons. ${description}. Environment: ${environment}. Bird's-eye orthographic view looking straight down, painterly digital art with rich detail and natural lighting, clear walkable areas and terrain features. No grid lines, no text, no labels, no characters, no creatures, no tokens, no watermark, no border.`;
}

export function buildMonsterTokenPrompt(
  name: string,
  appearance?: string,
): string {
  const detail = appearance && appearance.trim() ? `${appearance.trim()}. ` : "";
  return `A top-down circular token for a Dungeons & Dragons creature: ${name}. ${detail}Overhead view looking straight down at the creature, centered, painterly digital art, vivid colors, plain dark background. No text, no watermark, no border, no grid.`;
}

export function buildItemArtPrompt(description: string): string {
  return `A fantasy item illustration for a Dungeons & Dragons magic item or piece of equipment. ${description}. The single item shown centered on a plain neutral background, painterly digital art, rich detail, dramatic lighting. No text, no watermark, no border, no grid.`;
}

const LOCATION_KEYWORDS = [
  "tavern",
  "blacksmith",
  "smithy",
  "temple",
  "inn",
  "market",
  "marketplace",
  "shop",
  "library",
  "apothecary",
  "alchemist",
  "stable",
  "tower",
  "castle",
  "dungeon",
  "shrine",
  "bazaar",
  "guild",
];

/** Returns the first location keyword found in a chat message, or null. */
export function detectLocationKeyword(message: string): string | null {
  const lower = message.toLowerCase();
  for (const keyword of LOCATION_KEYWORDS) {
    const pattern = new RegExp(`\\b${keyword}\\b`);
    if (pattern.test(lower)) return keyword;
  }
  return null;
}
