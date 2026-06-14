// One-off ingestion script: fetches the SRD 5.1 dataset (CC-BY-4.0) from the
// 5e-bits/5e-database repository (2014 ruleset = SRD 5.1) and transforms each
// category into the Realms unified CompendiumEntry envelope, written as committed
// JSON under artifacts/api-server/src/lib/dnd/srd/.
//
// Run with: node scripts/build-srd.mjs
//
// The output JSON files are the source of truth at runtime; this script only
// needs to be re-run to refresh the SRD data.

import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "artifacts/api-server/src/lib/dnd/srd");
const BASE = "https://raw.githubusercontent.com/5e-bits/5e-database/main/src/2014/en";

async function fetchJson(file) {
  const res = await fetch(`${BASE}/${file}`);
  if (!res.ok) throw new Error(`Failed to fetch ${file}: ${res.status}`);
  return res.json();
}

const nm = (ref) => (ref && typeof ref === "object" ? ref.name : ref) ?? null;
const names = (arr) => (Array.isArray(arr) ? arr.map(nm).filter(Boolean) : []);
const clip = (s, n = 160) => {
  if (!s) return undefined;
  const t = String(s).replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

function entry(category, src, extra, data) {
  return {
    id: src.index,
    category,
    name: src.name,
    source: "srd",
    ...extra,
    data,
  };
}

function transformSpells(list) {
  return list.map((s) =>
    entry(
      "spells",
      s,
      {
        level: s.level,
        school: nm(s.school),
        classes: names(s.classes),
        summary:
          s.level === 0
            ? `${nm(s.school)} cantrip`
            : `Level ${s.level} ${nm(s.school)?.toLowerCase()}`,
      },
      {
        desc: s.desc ?? [],
        higherLevel: s.higher_level ?? [],
        range: s.range,
        components: s.components ?? [],
        material: s.material ?? null,
        ritual: !!s.ritual,
        duration: s.duration,
        concentration: !!s.concentration,
        castingTime: s.casting_time,
        level: s.level,
        attackType: s.attack_type ?? null,
        school: nm(s.school),
        classes: names(s.classes),
        subclasses: names(s.subclasses),
        damage: s.damage
          ? {
              damageType: nm(s.damage.damage_type),
              atSlotLevel: s.damage.damage_at_slot_level ?? null,
              atCharacterLevel: s.damage.damage_at_character_level ?? null,
            }
          : null,
      },
    ),
  );
}

function transformMonsters(list) {
  return list.map((m) =>
    entry(
      "monsters",
      m,
      {
        challengeRating: m.challenge_rating,
        monsterType: m.type,
        summary: `${m.size} ${m.type}, CR ${m.challenge_rating}`,
      },
      {
        size: m.size,
        type: m.type,
        alignment: m.alignment,
        armorClass: m.armor_class ?? [],
        hitPoints: m.hit_points,
        hitDice: m.hit_dice,
        speed: m.speed ?? {},
        abilityScores: {
          strength: m.strength,
          dexterity: m.dexterity,
          constitution: m.constitution,
          intelligence: m.intelligence,
          wisdom: m.wisdom,
          charisma: m.charisma,
        },
        proficiencies: (m.proficiencies ?? []).map((p) => ({
          name: nm(p.proficiency),
          value: p.value,
        })),
        damageVulnerabilities: m.damage_vulnerabilities ?? [],
        damageResistances: m.damage_resistances ?? [],
        damageImmunities: m.damage_immunities ?? [],
        conditionImmunities: names(m.condition_immunities),
        senses: m.senses ?? {},
        languages: m.languages ?? "",
        challengeRating: m.challenge_rating,
        proficiencyBonus: m.proficiency_bonus ?? null,
        xp: m.xp ?? null,
        specialAbilities: (m.special_abilities ?? []).map((a) => ({
          name: a.name,
          desc: a.desc,
        })),
        actions: (m.actions ?? []).map((a) => ({ name: a.name, desc: a.desc })),
        legendaryActions: (m.legendary_actions ?? []).map((a) => ({
          name: a.name,
          desc: a.desc,
        })),
      },
    ),
  );
}

function transformMagicItems(list) {
  return list.map((it) =>
    entry(
      "magic-items",
      it,
      {
        rarity: nm(it.rarity) ?? "Varies",
        summary: `${nm(it.equipment_category)}${
          nm(it.rarity) ? `, ${nm(it.rarity)}` : ""
        }`,
      },
      {
        equipmentCategory: nm(it.equipment_category),
        rarity: nm(it.rarity) ?? "Varies",
        desc: it.desc ?? [],
        isVariant: !!it.variant,
        variants: names(it.variants),
      },
    ),
  );
}

function transformEquipment(list) {
  return list.map((e) =>
    entry(
      "equipment",
      e,
      {
        summary:
          e.category_range || nm(e.gear_category) || nm(e.equipment_category),
      },
      {
        equipmentCategory: nm(e.equipment_category),
        gearCategory: nm(e.gear_category),
        weaponCategory: e.weapon_category ?? null,
        weaponRange: e.weapon_range ?? null,
        categoryRange: e.category_range ?? null,
        armorCategory: e.armor_category ?? null,
        cost: e.cost ?? null,
        weight: e.weight ?? null,
        damage: e.damage
          ? { dice: e.damage.damage_dice, type: nm(e.damage.damage_type) }
          : null,
        twoHandedDamage: e.two_handed_damage
          ? {
              dice: e.two_handed_damage.damage_dice,
              type: nm(e.two_handed_damage.damage_type),
            }
          : null,
        range: e.range ?? null,
        throwRange: e.throw_range ?? null,
        properties: names(e.properties),
        armorClass: e.armor_class ?? null,
        strMinimum: e.str_minimum ?? null,
        stealthDisadvantage: e.stealth_disadvantage ?? null,
        desc: e.desc ?? [],
        contents: names((e.contents ?? []).map((c) => c.item)),
      },
    ),
  );
}

function transformFeats(list) {
  return list.map((f) =>
    entry(
      "feats",
      f,
      { summary: clip((f.desc ?? [])[0]) },
      {
        prerequisites: (f.prerequisites ?? []).map((p) =>
          p.ability_score
            ? `${nm(p.ability_score)} ${p.minimum_score}`
            : JSON.stringify(p),
        ),
        desc: f.desc ?? [],
      },
    ),
  );
}

function transformSimpleDesc(category) {
  return (list) =>
    list.map((c) =>
      entry(
        category,
        c,
        { summary: clip((c.desc ?? [])[0]) },
        { desc: c.desc ?? [] },
      ),
    );
}

function transformRaces(list) {
  return list.map((r) =>
    entry(
      "races",
      r,
      { summary: `${r.size}, speed ${r.speed} ft.` },
      {
        speed: r.speed,
        size: r.size,
        sizeDescription: r.size_description,
        abilityBonuses: (r.ability_bonuses ?? []).map((b) => ({
          ability: nm(b.ability_score),
          bonus: b.bonus,
        })),
        alignment: r.alignment,
        age: r.age,
        languages: names(r.languages),
        languageDesc: r.language_desc,
        traits: names(r.traits),
        subraces: names(r.subraces),
      },
    ),
  );
}

function transformSubraces(list) {
  return list.map((s) =>
    entry(
      "subraces",
      s,
      { summary: `${nm(s.race)} subrace` },
      {
        race: nm(s.race),
        desc: s.desc ? [s.desc] : [],
        abilityBonuses: (s.ability_bonuses ?? []).map((b) => ({
          ability: nm(b.ability_score),
          bonus: b.bonus,
        })),
        racialTraits: names(s.racial_traits),
      },
    ),
  );
}

function transformClasses(list) {
  return list.map((c) =>
    entry(
      "classes",
      c,
      { summary: `d${c.hit_die} hit die` },
      {
        hitDie: c.hit_die,
        savingThrows: names(c.saving_throws),
        proficiencyChoices: (c.proficiency_choices ?? []).map((pc) => ({
          choose: pc.choose,
          desc: pc.desc,
        })),
        proficiencies: names(c.proficiencies),
        subclasses: names(c.subclasses),
        spellcastingAbility: c.spellcasting
          ? nm(c.spellcasting.spellcasting_ability)
          : null,
        startingEquipment: (c.starting_equipment ?? []).map((s) => ({
          name: nm(s.equipment),
          quantity: s.quantity,
        })),
      },
    ),
  );
}

function transformSubclasses(list) {
  return list.map((s) =>
    entry(
      "subclasses",
      s,
      { summary: `${nm(s.class)} — ${s.subclass_flavor}` },
      {
        class: nm(s.class),
        subclassFlavor: s.subclass_flavor,
        desc: s.desc ?? [],
      },
    ),
  );
}

function transformBackgrounds(list) {
  return list.map((b) =>
    entry(
      "backgrounds",
      b,
      { summary: nm(b.feature) ? `Feature: ${nm(b.feature)}` : undefined },
      {
        startingProficiencies: names(b.starting_proficiencies),
        feature: b.feature
          ? { name: b.feature.name, desc: b.feature.desc ?? [] }
          : null,
        personalityTraits: b.personality_traits?.from?.options
          ? b.personality_traits.from.options.map((o) => o.string)
          : [],
        ideals: b.ideals?.from?.options
          ? b.ideals.from.options.map((o) => o.desc)
          : [],
        bonds: b.bonds?.from?.options
          ? b.bonds.from.options.map((o) => o.string)
          : [],
        flaws: b.flaws?.from?.options
          ? b.flaws.from.options.map((o) => o.string)
          : [],
      },
    ),
  );
}

const JOBS = [
  ["spells", "5e-SRD-Spells.json", transformSpells],
  ["monsters", "5e-SRD-Monsters.json", transformMonsters],
  ["magic-items", "5e-SRD-Magic-Items.json", transformMagicItems],
  ["equipment", "5e-SRD-Equipment.json", transformEquipment],
  ["feats", "5e-SRD-Feats.json", transformFeats],
  ["conditions", "5e-SRD-Conditions.json", transformSimpleDesc("conditions")],
  ["damage-types", "5e-SRD-Damage-Types.json", transformSimpleDesc("damage-types")],
  ["races", "5e-SRD-Races.json", transformRaces],
  ["subraces", "5e-SRD-Subraces.json", transformSubraces],
  ["classes", "5e-SRD-Classes.json", transformClasses],
  ["subclasses", "5e-SRD-Subclasses.json", transformSubclasses],
  ["backgrounds", "5e-SRD-Backgrounds.json", transformBackgrounds],
];

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const manifest = [];
  for (const [category, file, fn] of JOBS) {
    const raw = await fetchJson(file);
    const out = fn(raw).sort((a, b) => a.name.localeCompare(b.name));
    await writeFile(
      path.join(OUT_DIR, `${category}.json`),
      JSON.stringify(out),
      "utf8",
    );
    manifest.push({ category, count: out.length });
    console.log(`${category}: ${out.length}`);
  }
  await writeFile(
    path.join(OUT_DIR, "manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8",
  );
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
