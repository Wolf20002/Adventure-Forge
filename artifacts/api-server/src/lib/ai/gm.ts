import { generateJson } from "./index";
import type {
  NpcAbilityScores,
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
};

export type GeneratedRecap = {
  title: string;
  content: RecapContent;
};

export type EncounterMonster = {
  name: string;
  challengeRating: string;
  count: number;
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
{"name":string,"race":string,"role":string,"challengeRating":string,"abilityScores":{"strength":number,"dexterity":number,"constitution":number,"intelligence":number,"wisdom":number,"charisma":number},"inventory":string[],"personality":string,"background":string,"wares":[{"item":string,"price":string}],"services":[{"service":string,"cost":string}]}
Ability scores are integers 1-20. challengeRating is a 5E CR string such as "0", "1/4", "2". role is the NPC occupation or class. inventory is 3-6 short item names (the NPC's personal possessions). personality is 1-2 sentences. background is a single paragraph.
wares is the goods this NPC sells to customers; services is the paid services they offer. Fill them ONLY when the NPC is a vendor or service provider, with entries appropriate to their role and location: a tavern keeper sells drinks/meals and offers a room for the night; a blacksmith sells weapons/armor and offers repairs; a healer offers healing/cures. Each price and cost is a realistic 5E coin value such as "5 sp", "2 gp", or "50 gp". If the NPC is not a merchant or service provider (e.g. a wandering hermit, a guard, a noble), return empty arrays for both wares and services rather than inventing any. Do not use emoji.`;

export function generateNpc(prompt: string, context?: string) {
  const user = context
    ? `Prompt: ${prompt}\nContext: ${context}`
    : `Prompt: ${prompt}`;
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

export function generateSettlement(input: {
  description: string;
  size: string;
}) {
  return generateJson<GeneratedSettlement>(
    SETTLEMENT_SYSTEM,
    `Size: ${input.size}\nDescription: ${input.description}`,
  );
}

const BACKGROUND_SYSTEM = `You are a Dungeons & Dragons character writer. Write an evocative character backstory. Respond ONLY with a JSON object of the exact shape:
{"backstory":string}
The backstory is 2-3 paragraphs separated by newlines. Match the requested tone. Do not use emoji.`;

export function generateBackground(input: {
  race: string;
  className: string;
  personality: string;
  tone: string;
}) {
  return generateJson<{ backstory: string }>(
    BACKGROUND_SYSTEM,
    `Race: ${input.race}\nClass: ${input.className}\nPersonality: ${input.personality}\nTone: ${input.tone}`,
  );
}

export function buildPortraitPrompt(description: string): string {
  return `A high quality fantasy character portrait for a Dungeons & Dragons character. ${description}. Painterly digital art, head and shoulders framing, dramatic lighting, neutral background. No text, no watermark, no border.`;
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

export function generateMapPlan(input: {
  description: string;
  level: number;
  cols: number;
  rows: number;
  environment: string;
}) {
  const system = MAP_PLAN_SYSTEM.replace(/COLS/g, String(input.cols)).replace(
    /ROWS/g,
    String(input.rows),
  );
  return generateJson<GeneratedMapPlan>(
    system,
    `Description: ${input.description}\nParty level: ${input.level}\nEnvironment: ${input.environment}\nGrid: ${input.cols} columns by ${input.rows} rows`,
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
  appearance: string,
): string {
  return `A top-down circular token for a Dungeons & Dragons creature: ${name}. ${appearance}. Overhead view looking straight down at the creature, centered, painterly digital art, vivid colors, plain dark background. No text, no watermark, no border, no grid.`;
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
