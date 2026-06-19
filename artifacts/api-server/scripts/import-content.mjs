// One-time importer: folds user-provided D&D JSON files (in attached_assets/)
// into the app-wide "Original" compendium pool (<category>.generated.json),
// tagged source: "original", so the entries appear everywhere SRD content does.
//
// Dedup policy: reject only exact word-for-word duplicates — same normalized
// name AND identical content fingerprint (computed with the app's own
// compendiumFingerprint helper). Duplicates inside a single batch collapse to
// one. Everything else is imported as-is (only the shape is normalized).
//
// Run with: node scripts/import-content.mjs

import { readFileSync, writeFileSync, readdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, "..");
const srdDir = path.join(apiRoot, "src/lib/dnd/srd");
const assetsDir = path.resolve(apiRoot, "../../attached_assets");

// --- 1. Bundle the app's normalize helpers so we reuse the exact fingerprint
//        and normalization logic instead of re-implementing it. -------------
const esbuild = await import("esbuild");
const tmp = mkdtempSync(path.join(tmpdir(), "import-helpers-"));
const helperOut = path.join(tmp, "helpers.mjs");
await esbuild.build({
  entryPoints: [path.join(apiRoot, "src/lib/import/normalize.ts")],
  outfile: helperOut,
  bundle: true,
  platform: "node",
  format: "esm",
  logLevel: "silent",
});
const { compendiumFingerprint } = await import(pathToFileURL(helperOut).href);

// --- 2. Small mapping helpers ----------------------------------------------
const clean = (v) => (typeof v === "string" ? v.trim() : "");
const titleCase = (v) =>
  clean(v)
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());

function slugify(name) {
  return clean(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const descArr = (txt) => {
  const t = clean(txt);
  return t ? [t] : [];
};

function parseCR(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  const frac = s.match(/^(\d+)\s*\/\s*(\d+)/);
  if (frac) {
    const n = Number(frac[1]);
    const d = Number(frac[2]);
    return d ? n / d : undefined;
  }
  const m = s.match(/-?\d+(\.\d+)?/);
  if (m) {
    const n = Number(m[0]);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function crLabel(cr) {
  if (cr === undefined) return undefined;
  if (cr === 0.125) return "1/8";
  if (cr === 0.25) return "1/4";
  if (cr === 0.5) return "1/2";
  return String(cr);
}

function parseClassList(v) {
  let parts = [];
  if (Array.isArray(v)) parts = v;
  else if (typeof v === "string") parts = v.split(/[,;/]/);
  else return undefined;
  const out = [];
  for (const p of parts) {
    const t = titleCase(p);
    if (t && !out.includes(t)) out.push(t);
  }
  return out.length ? out : undefined;
}

function parseComponents(v) {
  if (Array.isArray(v)) {
    const out = [];
    for (const c of v) {
      const u = clean(c).toUpperCase();
      if (u === "V" || u === "S" || u === "M") out.push(u);
    }
    return out.length ? out : undefined;
  }
  const s = clean(v).toUpperCase();
  if (!s || s === "NONE") return undefined;
  const out = [];
  if (/\bV\b/.test(s)) out.push("V");
  if (/\bS\b/.test(s)) out.push("S");
  if (/\bM\b/.test(s)) out.push("M");
  return out.length ? out : undefined;
}

const truthyFlag = (v) => {
  const s = clean(v).toLowerCase();
  if (!s) return false;
  return !(s === "no" || s === "none" || s === "false" || s === "0");
};

function parseRarity(raw) {
  const s = clean(raw).toLowerCase();
  if (!s) return undefined;
  if (s.includes("artifact")) return "Artifact";
  if (s.includes("legendary")) return "Legendary";
  if (s.includes("very rare")) return "Very Rare";
  if (s.includes("rare")) return "Rare";
  if (s.includes("uncommon")) return "Uncommon";
  if (s.includes("common")) return "Common";
  if (s.includes("varies")) return "Varies";
  if (s === "epic") return "Epic";
  if (s.includes("fabled")) return "Fabled";
  if (s.includes("unique")) return "Unique";
  if (s.includes("cypheos")) return "Cypheos";
  if (s.includes("covenant")) return "Covenant Item";
  return undefined;
}

// --- 3. Per-category mappers ------------------------------------------------
function mapMonster(e) {
  const p = e.properties || {};
  const name = clean(e.name);
  if (!name) return null;
  const size = clean(p.Size);
  const type = clean(p.Type).toLowerCase() || undefined;
  const alignment = clean(p.Alignment) || undefined;
  const cr = parseCR(p["Challenge Rating"]);
  const data = {};
  if (size) data.size = size;
  if (type) data.type = type;
  if (alignment) data.alignment = alignment;
  if (cr !== undefined) data.challengeRating = cr;
  // MonsterDetail renders named-entry sections, not a raw desc field, so the
  // source prose is carried as a single "Description" special ability.
  const prose = clean(e.description);
  if (prose) data.specialAbilities = [{ name: "Description", desc: prose }];
  const summary =
    [[size, type].filter(Boolean).join(" "), crLabel(cr) !== undefined ? `CR ${crLabel(cr)}` : null]
      .filter(Boolean)
      .join(", ") || undefined;
  const entry = { name, data };
  if (summary) entry.summary = summary;
  if (cr !== undefined) entry.challengeRating = cr;
  if (type) entry.monsterType = type;
  return entry;
}

function mapGenericSpell(e) {
  const p = e.properties || {};
  const name = clean(e.name);
  if (!name) return null;
  const level = parseCR(p.Level);
  const lvl = typeof level === "number" ? Math.trunc(level) : undefined;
  const school = titleCase(p.School) || undefined;
  const classes = parseClassList(p.Classes);
  const data = { desc: descArr(e.description) };
  if (lvl !== undefined) data.level = lvl;
  if (school) data.school = school;
  if (classes) data.classes = classes;
  const castingTime = clean(p["Casting Time"]);
  if (castingTime) data.castingTime = castingTime;
  const range = clean(p.Range) || clean(p["data-RangeAoe"]);
  if (range) data.range = range;
  const duration = clean(p.Duration);
  if (duration) data.duration = duration;
  const components = parseComponents(p.Components);
  if (components) data.components = components;
  const material = clean(p.Material);
  if (material) data.material = material;
  if (truthyFlag(p.Concentration)) data.concentration = true;
  if (truthyFlag(p.Ritual)) data.ritual = true;
  const summary =
    lvl === 0
      ? `${school ?? "Spell"} cantrip`
      : lvl !== undefined
        ? `Level ${lvl} ${(school ?? "").toLowerCase()}`.trim()
        : undefined;
  const entry = { name, data };
  if (summary) entry.summary = summary;
  if (lvl !== undefined) entry.level = lvl;
  if (school) entry.school = school;
  if (classes) entry.classes = classes;
  return entry;
}

function mapSrdSpell(e) {
  const name = clean(e.name);
  if (!name) return null;
  const lvl = typeof e.level === "number" ? e.level : parseCR(e.level);
  const level = typeof lvl === "number" ? Math.trunc(lvl) : undefined;
  const school = titleCase(e.school) || undefined;
  const classes = parseClassList(e.classes);
  const data = { desc: descArr(e.description) };
  if (level !== undefined) data.level = level;
  if (school) data.school = school;
  if (classes) data.classes = classes;
  const actionMap = {
    action: "1 action",
    bonusaction: "1 bonus action",
    bonus: "1 bonus action",
    reaction: "1 reaction",
    minute: "1 minute",
    hour: "1 hour",
  };
  const ct = clean(e.castingTime) || actionMap[clean(e.actionType).toLowerCase()];
  if (ct) data.castingTime = ct;
  const range = clean(e.range);
  if (range) data.range = range;
  const duration = clean(e.duration);
  if (duration) data.duration = duration;
  const components = parseComponents(e.components);
  if (components) data.components = components;
  const material = clean(e.material);
  if (material) data.material = material;
  if (e.concentration === true || truthyFlag(e.concentration)) data.concentration = true;
  if (e.ritual === true || truthyFlag(e.ritual)) data.ritual = true;
  const upgrade = clean(e.cantripUpgrade);
  if (upgrade) data.higherLevel = [upgrade];
  const summary =
    level === 0
      ? `${school ?? "Spell"} cantrip`
      : level !== undefined
        ? `Level ${level} ${(school ?? "").toLowerCase()}`.trim()
        : undefined;
  const entry = { name, data };
  if (summary) entry.summary = summary;
  if (level !== undefined) entry.level = level;
  if (school) entry.school = school;
  if (classes) entry.classes = classes;
  return entry;
}

function isMagic(p) {
  if (parseRarity(p["Item Rarity"])) return true;
  if (clean(p["Item Rarity"]).toLowerCase() === "yes") return true;
  if (truthyFlag(p["Requires Attunement"])) return true;
  const t = clean(p["Item Type"]).toLowerCase();
  if (/wondrous|potion|scroll|\bring\b|\brod\b|\bstaff\b|\bwand\b|tattoo|relic|\brune\b/.test(t))
    return true;
  return false;
}

function mapItemCommon(e) {
  const p = e.properties || {};
  const name = clean(e.name);
  if (!name) return null;
  const data = { desc: descArr(e.description) };
  const itemType = clean(p["Item Type"]);
  if (itemType) data.itemType = itemType;
  const weight = clean(p.Weight);
  if (weight) data.weight = weight;
  const damage = clean(p.Damage);
  if (damage) data.damage = damage;
  const damageType = clean(p["Damage Type"]);
  if (damageType) data.damageType = damageType;
  const props = clean(p.Properties);
  if (props) data.properties = props;
  const ac = clean(p.AC) || clean(p["Armor Class"]);
  if (ac) data.armorClass = ac;
  const mastery = clean(p.Mastery);
  if (mastery) data.mastery = mastery;
  return { name, data, itemType };
}

function mapMagicItem(e) {
  const base = mapItemCommon(e);
  if (!base) return null;
  const p = e.properties || {};
  const rarity = parseRarity(p["Item Rarity"]);
  if (rarity) base.data.rarity = rarity;
  if (truthyFlag(p["Requires Attunement"])) base.data.requiresAttunement = true;
  const summary =
    [base.itemType || "Magic Item", rarity].filter(Boolean).join(", ") || undefined;
  const entry = { name: base.name, data: base.data };
  if (summary) entry.summary = summary;
  if (rarity) entry.rarity = rarity;
  delete base.itemType;
  return entry;
}

function mapEquipment(e) {
  const base = mapItemCommon(e);
  if (!base) return null;
  const summary = base.itemType || "Adventuring Gear";
  const entry = { name: base.name, data: base.data, summary };
  delete base.itemType;
  return entry;
}

function mapClass(e) {
  const p = e.properties || {};
  const name = clean(e.name);
  if (!name) return null;
  const data = { desc: descArr(e.description) };
  const hd = parseCR(p["Hit Die"]);
  const hitDie = typeof hd === "number" ? Math.trunc(hd) : undefined;
  if (hitDie !== undefined) data.hitDie = hitDie;
  const primary = clean(p["Suggested Abilities"]) || clean(p["Spellcasting Ability"]);
  if (primary) data.primaryAbility = primary;
  if (clean(p["Spellcasting Ability"]) || clean(p["Caster Progression"]))
    data.isSpellcaster = true;
  const entry = { name, data };
  if (hitDie !== undefined) entry.summary = `d${hitDie} hit die`;
  return entry;
}

function mapSpecies(e) {
  const name = clean(e.name);
  if (!name) return null;
  const data = { desc: descArr(e.description) };
  return { name, data };
}

// --- 4. Existing-content index + id helpers --------------------------------
function readJson(file) {
  try {
    return JSON.parse(readFileSync(path.join(srdDir, file), "utf8"));
  } catch {
    return [];
  }
}

function readSource(prefix, exclude) {
  const file = readdirSync(assetsDir).find(
    (f) =>
      f.startsWith(prefix) &&
      f.endsWith(".json") &&
      (!exclude || !exclude.some((x) => f.startsWith(x))),
  );
  if (!file) throw new Error(`Source file for "${prefix}" not found`);
  return JSON.parse(readFileSync(path.join(assetsDir, file), "utf8"));
}

const norm = (name) => clean(name).toLowerCase();
const dedupKey = (category, entry) =>
  `${norm(entry.name)}\u0000${compendiumFingerprint(category, entry.name, entry.data, entry.summary)}`;

function buildEntry(category, entry, id) {
  const out = { id, category, name: clean(entry.name), source: "original" };
  if (entry.level !== undefined) out.level = entry.level;
  if (entry.school) out.school = entry.school;
  if (entry.classes) out.classes = entry.classes;
  if (entry.challengeRating !== undefined) out.challengeRating = entry.challengeRating;
  if (entry.monsterType) out.monsterType = entry.monsterType;
  if (entry.rarity) out.rarity = entry.rarity;
  if (entry.summary) out.summary = entry.summary;
  out.data = entry.data;
  return out;
}

function processCategory(category, candidates) {
  const srd = readJson(`${category}.json`);
  const existingGen = readJson(`${category}.generated.json`);

  const seenKeys = new Set();
  for (const e of [...srd, ...existingGen]) {
    seenKeys.add(`${norm(e.name)}\u0000${compendiumFingerprint(category, e.name, e.data ?? {}, e.summary)}`);
  }
  const takenIds = new Set([...srd, ...existingGen].map((e) => e.id));

  const assignId = (name) => {
    const base = slugify(name) || "entry";
    let id = base;
    let n = 2;
    while (takenIds.has(id)) id = `${base}-${n++}`;
    takenIds.add(id);
    return id;
  };

  const kept = [];
  let rejected = 0;
  for (const cand of candidates) {
    if (!cand) continue;
    const key = dedupKey(category, cand);
    if (seenKeys.has(key)) {
      rejected++;
      continue;
    }
    seenKeys.add(key);
    kept.push(buildEntry(category, cand, assignId(cand.name)));
  }

  const merged = [...existingGen, ...kept];
  writeFileSync(
    path.join(srdDir, `${category}.generated.json`),
    JSON.stringify(merged, null, 2) + "\n",
  );
  return { imported: kept.length, rejected, total: candidates.filter(Boolean).length };
}

// --- 5. Run ----------------------------------------------------------------
const monstersSrc = readSource("monsters");
const itemsSrc = readSource("items");
const spellsSrc = readSource("spells", ["srd-5.2-spells"]);
const srdSpellsSrc = readSource("srd-5.2-spells");
const classesSrc = readSource("classes");
const speciesSrc = readSource("species");

const itemCandsMagic = [];
const itemCandsEquip = [];
for (const e of itemsSrc) {
  const p = e.properties || {};
  if (isMagic(p)) itemCandsMagic.push(mapMagicItem(e));
  else itemCandsEquip.push(mapEquipment(e));
}

const report = {
  monsters: processCategory("monsters", monstersSrc.map(mapMonster)),
  spells: processCategory("spells", [
    ...spellsSrc.map(mapGenericSpell),
    ...srdSpellsSrc.map(mapSrdSpell),
  ]),
  "magic-items": processCategory("magic-items", itemCandsMagic),
  equipment: processCategory("equipment", itemCandsEquip),
  classes: processCategory("classes", classesSrc.map(mapClass)),
  races: processCategory("races", speciesSrc.map(mapSpecies)),
};

console.log("\n=== Import report (per section) ===");
for (const [cat, r] of Object.entries(report)) {
  console.log(
    `${cat.padEnd(12)} imported ${String(r.imported).padStart(6)}  rejected ${String(
      r.rejected,
    ).padStart(6)}  (of ${r.total} candidates)`,
  );
}
