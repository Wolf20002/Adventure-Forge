import { Router, type IRouter, type Request } from "express";
import { eq, asc } from "drizzle-orm";
import { db, compendiumEntriesTable } from "@workspace/db";
import {
  ListRacesResponse,
  ListClassesResponse,
  ListBackgroundsResponse,
  ListSkillsResponse,
  ListEquipmentResponse,
} from "@workspace/api-zod";
import {
  RACES,
  CLASSES,
  BACKGROUNDS,
  SKILLS,
  EQUIPMENT,
  type RaceRef,
  type ClassReference,
  type BackgroundRef,
  type ReferenceSource,
} from "../lib/dnd/referenceData";
import {
  CASTER_TYPE,
  SPELLCASTING_ABILITY,
  SUBCLASS_LEVEL,
} from "../lib/dnd/rules";
import { currentUserId } from "../lib/auth";
import {
  getOfficialEntries,
  type CompendiumCategory,
  type CompendiumEntry,
} from "../lib/dnd/srd";
import { normalizeCompendiumData } from "../lib/import/normalize";

type ReferenceFilter = "official" | "homebrew" | undefined;

function parseSource(req: Request): ReferenceFilter {
  const s = req.query.source;
  if (s === "official" || s === "homebrew") return s;
  return undefined;
}

const router: IRouter = Router();

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function num(v: unknown, fallback: number): number {
  return typeof v === "number" ? v : fallback;
}

function strArray(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];
}

function descToString(data: Record<string, unknown>): string {
  if (typeof data.description === "string") return data.description;
  if (Array.isArray(data.desc)) {
    return data.desc.filter((p) => typeof p === "string").join("\n\n");
  }
  if (typeof data.desc === "string") return data.desc;
  if (typeof data.flavor === "string") return data.flavor;
  if (typeof data.summary === "string") return data.summary;
  return "";
}

/**
 * Homebrew is a single global pool shared by all users, de-duplicated by slug
 * (earliest-created wins) so the same imported entry contributed by several
 * users only appears once in the character creator.
 */
async function loadHomebrew(
  category: CompendiumCategory,
): Promise<{ id: string; name: string; data: Record<string, unknown> }[]> {
  const rows = await db
    .select({
      id: compendiumEntriesTable.id,
      name: compendiumEntriesTable.name,
      slug: compendiumEntriesTable.slug,
      data: compendiumEntriesTable.data,
    })
    .from(compendiumEntriesTable)
    .where(eq(compendiumEntriesTable.category, category))
    .orderBy(asc(compendiumEntriesTable.createdAt));
  const seen = new Set<string>();
  const result: { id: string; name: string; data: Record<string, unknown> }[] =
    [];
  for (const r of rows) {
    const key = r.slug || slugify(r.name);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: r.id,
      name: r.name,
      data: normalizeCompendiumData(category, r.name, r.data ?? {}),
    });
  }
  return result;
}

function toRaceRef(name: string, data: Record<string, unknown>): RaceRef {
  const increases = Array.isArray(data.abilityScoreIncreases)
    ? (data.abilityScoreIncreases as unknown[])
        .map((x) => {
          if (!x || typeof x !== "object") return null;
          const o = x as Record<string, unknown>;
          if (typeof o.ability !== "string" || typeof o.bonus !== "number")
            return null;
          return { ability: o.ability, bonus: o.bonus };
        })
        .filter((x): x is { ability: string; bonus: number } => x !== null)
    : [];
  return {
    id: slugify(name),
    name,
    description: descToString(data),
    speed: num(data.speed, 30),
    size: str(data.size, "Medium"),
    abilityScoreIncreases: increases,
    traits: strArray(data.traits),
  };
}

function toClassRef(name: string, data: Record<string, unknown>): ClassReference {
  return {
    id: slugify(name),
    name,
    description: descToString(data),
    hitDie: num(data.hitDie, 8),
    primaryAbility: str(data.primaryAbility, ""),
    savingThrowProficiencies: strArray(data.savingThrowProficiencies),
    skillChoices: strArray(data.skillChoices),
    skillChoiceCount: num(data.skillChoiceCount, 2),
    isSpellcaster:
      typeof data.isSpellcaster === "boolean" ? data.isSpellcaster : false,
  };
}

function featureToString(v: unknown): string {
  if (typeof v === "string") return v;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.name === "string") return o.name;
  }
  return "";
}

function toBackgroundRef(
  name: string,
  data: Record<string, unknown>,
): BackgroundRef {
  return {
    id: slugify(name),
    name,
    description: descToString(data),
    skillProficiencies: strArray(data.skillProficiencies),
    feature: featureToString(data.feature),
  };
}

function userId(req: Request): string {
  return currentUserId(req);
}

/**
 * Builds the official reference list for a category from the bundled compendium
 * pool (SRD baseline + AI-authored originals), enriching each entry with the
 * curated hard-coded reference data when available (which carries clean
 * skill-choice/ability fields the raw SRD JSON lacks). De-duplicated by id.
 */
function buildOfficial<T extends { id: string; source?: ReferenceSource }>(
  category: CompendiumCategory,
  curated: T[],
  map: (entry: CompendiumEntry) => T,
): T[] {
  const curatedById = new Map(curated.map((c) => [c.id, c]));
  const out: T[] = [];
  const seen = new Set<string>();
  for (const entry of getOfficialEntries(category)) {
    const base = curatedById.get(entry.id) ?? map(entry);
    out.push({ ...base, id: entry.id, source: entry.source });
    seen.add(entry.id);
  }
  // Include any curated entries not represented in the bundled pool.
  for (const c of curated) {
    if (!seen.has(c.id)) {
      out.push({ ...c, source: c.source ?? "srd" });
      seen.add(c.id);
    }
  }
  return out;
}

router.get("/reference/races", async (req, res): Promise<void> => {
  const source = parseSource(req);
  const result: RaceRef[] = [];
  if (source !== "homebrew") {
    result.push(
      ...buildOfficial(
        "races",
        RACES,
        (e) => toRaceRef(e.name, e.data) as RaceRef,
      ),
    );
  }
  if (source !== "official") {
    const officialIds = new Set(result.map((r) => r.id));
    for (const r of await loadHomebrew("races")) {
      const ref: RaceRef = { ...toRaceRef(r.name, r.data), source: "homebrew" };
      if (!officialIds.has(ref.id)) result.push(ref);
    }
  }
  res.json(ListRacesResponse.parse(result));
});

router.get("/reference/classes", async (req, res): Promise<void> => {
  const source = parseSource(req);
  const list: ClassReference[] = [];
  if (source !== "homebrew") {
    list.push(
      ...buildOfficial(
        "classes",
        CLASSES,
        (e) => toClassRef(e.name, e.data) as ClassReference,
      ),
    );
  }
  if (source !== "official") {
    const officialIds = new Set(list.map((c) => c.id));
    for (const r of await loadHomebrew("classes")) {
      const ref: ClassReference = {
        ...toClassRef(r.name, r.data),
        source: "homebrew",
      };
      if (!officialIds.has(ref.id)) list.push(ref);
    }
  }
  const enriched = list.map((c) => {
    const key = c.id.toLowerCase();
    return {
      ...c,
      spellcastingAbility: SPELLCASTING_ABILITY[key] ?? null,
      casterType: CASTER_TYPE[key] ?? "none",
      subclassLevel: SUBCLASS_LEVEL[key] ?? 3,
    };
  });
  res.json(ListClassesResponse.parse(enriched));
});

router.get("/reference/backgrounds", async (req, res): Promise<void> => {
  const source = parseSource(req);
  const result: BackgroundRef[] = [];
  if (source !== "homebrew") {
    result.push(
      ...buildOfficial(
        "backgrounds",
        BACKGROUNDS,
        (e) => toBackgroundRef(e.name, e.data) as BackgroundRef,
      ),
    );
  }
  if (source !== "official") {
    const officialIds = new Set(result.map((b) => b.id));
    for (const r of await loadHomebrew("backgrounds")) {
      const ref: BackgroundRef = {
        ...toBackgroundRef(r.name, r.data),
        source: "homebrew",
      };
      if (!officialIds.has(ref.id)) result.push(ref);
    }
  }
  res.json(ListBackgroundsResponse.parse(result));
});

router.get("/reference/skills", async (_req, res): Promise<void> => {
  res.json(ListSkillsResponse.parse(SKILLS));
});

router.get("/reference/equipment", async (_req, res): Promise<void> => {
  res.json(ListEquipmentResponse.parse(EQUIPMENT));
});

export default router;
