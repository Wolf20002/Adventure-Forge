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
  casterTypeFor,
  spellcastingAbilityFor,
  subclassLevelFor,
} from "../lib/dnd/rules";
import {
  slugify,
  toRaceRef,
  toClassRef,
  toBackgroundRef,
} from "../lib/dnd/content";
import { currentUserId } from "../lib/auth";
import {
  getOfficialEntries,
  canonicalKey,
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

function userId(req: Request): string {
  return currentUserId(req);
}

/**
 * Builds the official reference list for a category from the bundled compendium
 * pool (SRD baseline + AI-authored originals), enriching each entry with the
 * curated hard-coded reference data when available (which carries clean
 * skill-choice/ability fields the raw SRD JSON lacks). De-duplicated by id.
 */
function buildOfficial<
  T extends { id: string; name: string; source?: ReferenceSource },
>(
  category: CompendiumCategory,
  curated: T[],
  map: (entry: CompendiumEntry) => T,
): T[] {
  const curatedById = new Map(curated.map((c) => [c.id, c]));
  const out: T[] = [];
  const seen = new Set<string>();
  // getOfficialEntries is already de-duplicated by canonical key, but we key the
  // assembled list the same way so curated entries can't reintroduce a dupe.
  for (const entry of getOfficialEntries(category)) {
    const key = canonicalKey(entry);
    if (seen.has(key)) continue;
    seen.add(key);
    const base = curatedById.get(entry.id) ?? map(entry);
    out.push({ ...base, id: entry.id, source: entry.source });
  }
  // Include any curated entries not represented in the bundled pool.
  for (const c of curated) {
    const key = canonicalKey(c);
    if (!seen.has(key)) {
      out.push({ ...c, source: c.source ?? "srd" });
      seen.add(key);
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
    const officialKeys = new Set(result.map((r) => canonicalKey(r)));
    for (const r of await loadHomebrew("races")) {
      const ref: RaceRef = { ...toRaceRef(r.name, r.data), source: "homebrew" };
      if (!officialKeys.has(canonicalKey(ref))) result.push(ref);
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
    const officialKeys = new Set(list.map((c) => canonicalKey(c)));
    for (const r of await loadHomebrew("classes")) {
      const ref: ClassReference = {
        ...toClassRef(r.name, r.data),
        source: "homebrew",
      };
      if (!officialKeys.has(canonicalKey(ref))) list.push(ref);
    }
  }
  const enriched = list.map((c) => ({
    ...c,
    spellcastingAbility: spellcastingAbilityFor(c.name),
    casterType: casterTypeFor(c.name),
    subclassLevel: subclassLevelFor(c.name),
  }));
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
    const officialKeys = new Set(result.map((b) => canonicalKey(b)));
    for (const r of await loadHomebrew("backgrounds")) {
      const ref: BackgroundRef = {
        ...toBackgroundRef(r.name, r.data),
        source: "homebrew",
      };
      if (!officialKeys.has(canonicalKey(ref))) result.push(ref);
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
