import { Router, type IRouter, type Request } from "express";
import { and, eq, asc } from "drizzle-orm";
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
} from "../lib/dnd/referenceData";
import {
  CASTER_TYPE,
  SPELLCASTING_ABILITY,
  SUBCLASS_LEVEL,
} from "../lib/dnd/rules";
import { currentUserId } from "../lib/auth";
import type { CompendiumCategory } from "../lib/dnd/srd";
import { normalizeCompendiumData } from "../lib/import/normalize";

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
  if (typeof data.summary === "string") return data.summary;
  return "";
}

async function loadHomebrew(
  userId: string,
  category: CompendiumCategory,
): Promise<{ id: string; name: string; data: Record<string, unknown> }[]> {
  const rows = await db
    .select({
      id: compendiumEntriesTable.id,
      name: compendiumEntriesTable.name,
      data: compendiumEntriesTable.data,
    })
    .from(compendiumEntriesTable)
    .where(
      and(
        eq(compendiumEntriesTable.userId, userId),
        eq(compendiumEntriesTable.category, category),
      ),
    )
    .orderBy(asc(compendiumEntriesTable.name));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    data: normalizeCompendiumData(category, r.name, r.data ?? {}),
  }));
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

/** Drops homebrew entries whose id collides with a built-in reference id. */
function mergeUnique<T extends { id: string }>(base: T[], extra: T[]): T[] {
  const seen = new Set(base.map((b) => b.id));
  const merged = [...base];
  for (const item of extra) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

function userId(req: Request): string {
  return currentUserId(req);
}

router.get("/reference/races", async (req, res): Promise<void> => {
  const homebrew = (await loadHomebrew(userId(req), "races")).map((r) =>
    toRaceRef(r.name, r.data),
  );
  res.json(ListRacesResponse.parse(mergeUnique(RACES, homebrew)));
});

router.get("/reference/classes", async (req, res): Promise<void> => {
  const homebrew = (await loadHomebrew(userId(req), "classes")).map((r) =>
    toClassRef(r.name, r.data),
  );
  const enriched = mergeUnique(CLASSES, homebrew).map((c) => {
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
  const homebrew = (await loadHomebrew(userId(req), "backgrounds")).map((r) =>
    toBackgroundRef(r.name, r.data),
  );
  res.json(ListBackgroundsResponse.parse(mergeUnique(BACKGROUNDS, homebrew)));
});

router.get("/reference/skills", async (_req, res): Promise<void> => {
  res.json(ListSkillsResponse.parse(SKILLS));
});

router.get("/reference/equipment", async (_req, res): Promise<void> => {
  res.json(ListEquipmentResponse.parse(EQUIPMENT));
});

export default router;
