import { openai } from "@workspace/integrations-openai-ai-server";
import { AI_TEXT_MODEL, generateJson } from "../ai";
import { COMPENDIUM_CATEGORIES } from "../dnd/srd";

/**
 * Candidate types the importer can produce: every compendium category plus
 * standalone NPCs and adventure (story) hooks for the DM tools.
 */
export const IMPORT_TYPES = [
  ...COMPENDIUM_CATEGORIES,
  "npc",
  "hook",
] as const;

export type ImportType = (typeof IMPORT_TYPES)[number];

export function isImportType(value: string): value is ImportType {
  return (IMPORT_TYPES as readonly string[]).includes(value);
}

export type ExtractedCandidate = {
  type: ImportType;
  name: string;
  summary: string;
  data: Record<string, unknown>;
};

/**
 * Transcribe text from a scanned page image using the existing OpenAI vision
 * model. Returns plain text (best effort); never throws to the caller.
 */
export async function ocrImage(
  buffer: Buffer,
  contentType: string,
): Promise<string> {
  const mime = contentType && contentType.startsWith("image/")
    ? contentType
    : "image/png";
  const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
  try {
    const response = await openai.chat.completions.create({
      model: AI_TEXT_MODEL,
      max_completion_tokens: 4096,
      messages: [
        {
          role: "system",
          content:
            "You are an OCR engine. Transcribe every piece of readable text " +
            "from the supplied image exactly as written. Output only the " +
            "transcribed text with no commentary or formatting notes. Do not " +
            "use emoji.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Transcribe all text in this image." },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    });
    return response.choices[0]?.message?.content ?? "";
  } catch {
    return "";
  }
}

/**
 * Splits long text into chunks small enough for a single extraction call,
 * preferring paragraph boundaries so content is not split mid-stat-block.
 */
export function chunkText(text: string, maxChars = 6000): string[] {
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const paragraphs = clean.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = "";
  for (const para of paragraphs) {
    const piece = para.length > maxChars ? para.slice(0, maxChars) : para;
    if (current.length + piece.length + 2 > maxChars && current) {
      chunks.push(current.trim());
      current = "";
    }
    current += (current ? "\n\n" : "") + piece;
    // A single oversized paragraph: hard-split the remainder.
    if (para.length > maxChars) {
      let rest = para.slice(maxChars);
      while (rest.length > 0) {
        chunks.push(current.trim());
        current = rest.slice(0, maxChars);
        rest = rest.slice(maxChars);
      }
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

const EXTRACT_SYSTEM = `You are a Dungeons & Dragons 5th Edition content extraction engine.
You are given a slice of text from a D&D 5E sourcebook (the user owns it).
Identify every discrete, reusable piece of 5E game content in the text and return it as structured JSON.

Allowed "type" values (use exactly these strings):
- spells, monsters, magic-items, equipment, feats, conditions, damage-types, races, subraces, classes, subclasses, backgrounds
- npc  (a named non-player character / stat-blocked individual)
- hook (a story hook, plot seed, quest, or adventure premise)

Return STRICT JSON shaped exactly as:
{"entries":[{"type":"<one of the allowed types>","name":"<entry name>","summary":"<one or two sentence plain summary>","data":{ ... }}]}

Rules:
- "data" must hold the full structured fields for that entry, using the conventional 5E field names:
  - spells: { level (number, 0 for cantrips), school, castingTime, range, components (array), duration, concentration (bool), ritual (bool), desc (array of paragraphs), higherLevel (array), classes (array) }
  - monsters: { challengeRating (number), monsterType, size, alignment, armorClass (number), hitPoints (number), hitDice, speed (object), abilityScores { strength, dexterity, constitution, intelligence, wisdom, charisma }, senses, languages, specialAbilities (array of {name,desc}), actions (array of {name,desc}), legendaryActions (array) }
  - magic-items: { rarity, requiresAttunement (bool), desc (array) }
  - equipment: { cost, weight, desc (array) }
  - feats / conditions / damage-types / races / subraces / classes / subclasses / backgrounds: include the descriptive prose under "desc" (array of paragraphs) plus any obvious structured fields (e.g. races: { speed (number), size, abilityScoreIncreases: [{ability,bonus}], traits: [strings] }).
  - subraces: also include "race" (the exact name of the parent race this subrace belongs to, e.g. "Elf"), "abilityBonuses": [{ability,bonus}], and "racialTraits": [strings].
  - subclasses: also include "class" (the exact name of the parent class this subclass belongs to, e.g. "Wizard").
  - npc: { race, role, challengeRating, abilityScores { strength, dexterity, constitution, intelligence, wisdom, charisma }, personality, background, inventory (array of strings) }
  - hook: { premise, keyNpcs (array of strings), consequence }
- Put level, school, classes, challengeRating, monsterType, and rarity INSIDE "data" when relevant (not at the top level).
- Only extract genuine D&D 5E content. Skip tables of contents, indexes, page numbers, credits, legal text, advertisements, and pure art/flavor with no mechanics.
- If the slice contains no extractable content, return {"entries":[]}.
- Never invent content that is not present in the text. Do not use emoji.`;

const ALLOWED = new Set<string>(IMPORT_TYPES);

function coerceData(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * Runs one extraction pass over a single text chunk. Returns [] (never throws)
 * so a single bad chunk cannot abort the whole import job.
 */
export async function extractCandidatesFromChunk(
  chunk: string,
): Promise<ExtractedCandidate[]> {
  let parsed: { entries?: unknown };
  try {
    parsed = await generateJson<{ entries?: unknown }>(EXTRACT_SYSTEM, chunk);
  } catch {
    return [];
  }
  const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
  const out: ExtractedCandidate[] = [];
  for (const raw of entries) {
    if (!raw || typeof raw !== "object") continue;
    const e = raw as Record<string, unknown>;
    const type = typeof e.type === "string" ? e.type : "";
    const name = typeof e.name === "string" ? e.name.trim() : "";
    if (!ALLOWED.has(type) || !name) continue;
    out.push({
      type: type as ImportType,
      name,
      summary: typeof e.summary === "string" ? e.summary.trim() : "",
      data: coerceData(e.data),
    });
  }
  return out;
}
