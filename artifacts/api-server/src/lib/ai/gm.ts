import { generateJson } from "./index";
import type { NpcAbilityScores, RecapContent } from "@workspace/db";

export type GeneratedNpc = {
  name: string;
  race: string;
  role: string;
  challengeRating: string;
  abilityScores: NpcAbilityScores;
  inventory: string[];
  personality: string;
  background: string;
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

export type GeneratedEncounter = {
  name: string;
  monsters: EncounterMonster[];
  tactics: string;
  flavor: string;
  xpReward: number;
};

export type GeneratedHook = {
  title: string;
  premise: string;
  keyNpcs: string[];
  consequence: string;
};

const NPC_SYSTEM = `You are a Dungeons & Dragons 5th Edition game master assistant. Generate a single non-player character. Respond ONLY with a JSON object of the exact shape:
{"name":string,"race":string,"role":string,"challengeRating":string,"abilityScores":{"strength":number,"dexterity":number,"constitution":number,"intelligence":number,"wisdom":number,"charisma":number},"inventory":string[],"personality":string,"background":string}
Ability scores are integers 1-20. challengeRating is a 5E CR string such as "0", "1/4", "2". role is the NPC occupation or class. inventory is 3-6 short item names. personality is 1-2 sentences. background is a single paragraph. Do not use emoji.`;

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
{"name":string,"monsters":[{"name":string,"challengeRating":string,"count":number}],"tactics":string,"flavor":string,"xpReward":number}
Use real 5E SRD monsters appropriate to the terrain and difficulty. challengeRating is a CR string. count is a positive integer. xpReward is the total adjusted XP. tactics is 1-2 sentences of how the monsters fight. flavor is 1-2 sentences of scene description. Do not use emoji.`;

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

export function buildMonsterPrompt(description: string): string {
  return `A high quality fantasy creature token for a Dungeons & Dragons battle map. ${description}. Full-body, centered subject facing the viewer, painterly digital art, dramatic lighting, plain neutral background suitable for cropping into a circular token. No text, no watermark, no border.`;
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
