// One-off normalizer: parses messy "wall of text" race entries in
// races.generated.json into structured fields (abilityScoreIncreases, size,
// speed, traits) so they render like the clean reference cards. Lore is kept as
// readable description paragraphs. Run with `--dry` to preview without writing.
//
//   node scripts/normalize-races.mjs [--dry] [--only=id1,id2]
//
// The source SRD prose uses three header delimiters interchangeably across
// entries — "Size." (period), "Size ." (space-period typography), and "Size:"
// (colon) — plus a handful of entries with no machine-readable markers at all.
// This script handles all of them and never drops descriptive text: anything it
// cannot fold into a dedicated field is preserved as a trait or as lore.
//
// Idempotent: entries that already carry a structured size/speed (the
// hand-authored reference cards) are skipped so re-running never corrupts them.

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(HERE, "../src/lib/dnd/srd/races.generated.json");

const ABILITIES = [
  "strength",
  "dexterity",
  "constitution",
  "intelligence",
  "wisdom",
  "charisma",
];
const ABIL_RE = ABILITIES.join("|");

const SIZE_RE = /\b(Tiny|Small|Medium|Large|Huge|Gargantuan)\b/;

// Leading words that mark a candidate "header" as really a mid-prose sentence
// fragment (e.g. "See Innate Shapeshifting.") rather than a trait label.
const HEADER_STOP = new Set(
  (
    "see when if once you your choose as this that these those after starting in on at " +
    "while during whenever each they their it instead for also such most some all unlike " +
    "additionally however because although though so but and or to a an the he she we"
  ).split(" "),
);

function isFalseHeader(header) {
  const words = header.split(/\s+/);
  if (words.length > 6) return true;
  return HEADER_STOP.has(words[0].toLowerCase());
}

// Words that carry no information once size/speed values are extracted. Used to
// decide whether a Size/Speed body has leftover flavor worth keeping.
const STAT_STOP = new Set(
  (
    "tiny small medium large huge gargantuan or your you size sized is are be the " +
    "a an of base walking speed feet ft foot standing about tall this and to has have"
  ).split(" "),
);

function squish(s) {
  return String(s).replace(/\s+/g, " ").trim();
}

function descToText(desc) {
  if (Array.isArray(desc)) return desc.filter((d) => typeof d === "string").join(" ");
  if (typeof desc === "string") return desc;
  return "";
}

// Normalizes the three header delimiters and removes trait-list boilerplate so a
// single period-based parser can handle every entry:
//   - "word ." typography collapses to "word."
//   - Title-Case "Header:" colon labels become "Header." period labels
//   - "you have the following traits:" style lead-ins are dropped
function preprocess(text) {
  let t = squish(text);
  t = t.replace(/([A-Za-z0-9'’”)\]])\s+\./g, "$1.");
  // Drop trait-list lead-ins. Prefixes are anchored/bounded so a preceding stat
  // value (e.g. "Speed: 30 feet As a keenok, you have these special traits:")
  // is never swallowed along with the boilerplate.
  // Replace with ". " (not " ") so a label exposed right after the boilerplate is
  // preceded by a sentence boundary the period parser can anchor to.
  const asPrefix = "(?:\\b(?:as|being)\\s+an?\\s+[^.:!?]{0,40}?,?\\s*)?";
  t = t.replace(new RegExp(`${asPrefix}\\byou have these special traits\\s*[:.]`, "gi"), ". ");
  t = t.replace(
    new RegExp(`${asPrefix}\\byou have the following[^.:!?]{0,40}?traits?\\s*[:.]`, "gi"),
    ". ",
  );
  t = t.replace(/\b[A-Za-z][A-Za-z'’ ]*?\bhas the following[^.:!?]{0,40}?traits?\s*[:.]/gi, ". ");
  t = t.replace(/\byou benefit from the following\s*[:.]/gi, ". ");
  t = t.replace(/\b(?:your|the)\b[^.:!?]{0,40}?\bcharacter has several special traits\s*[.:]/gi, ". ");
  // Tidy "<clause>, . Next" artifacts left when a boilerplate clause is removed.
  t = t.replace(/[,;]\s*\.\s*/g, ". ");
  // Canonicalize the ability-score label so lower/mixed case is recognized.
  t = t.replace(/\bability\s+scores?\s+increases?\b(?=\s*[.:])/gi, "Ability Score Increase");
  // Known stat labels first, matched exactly so a tightly-packed block
  // ("Type: Humanoid Size: Medium Speed: 30 feet") does not fold the bare value
  // into the next label. A leading period terminates the preceding short value.
  t = t.replace(
    /\b(Creature Type|Ability Score Increases?|Ability Scores|Size|Speed|Age|Alignment|Languages)\s*:\s+/g,
    ". $1. ",
  );
  // Remaining Title-Case colon labels (long-value traits like "Darkvision:").
  t = t.replace(/\b([A-Z][A-Za-z'’]*(?:\s+[A-Za-z'’]+){0,4})\s*:\s+/g, "$1. ");
  t = t.replace(/\.\s*\.(\s*\.)*\s*/g, ". ");
  return squish(t);
}

// Index where the mechanical (traits) section begins: the first strong anchor.
function findTraitStart(text) {
  const re =
    /\b(Creature Type|Ability Score Increases?|Ability Scores|Age|Alignment|Size|Speed|Languages)\s*[.:]\s/;
  const m = re.exec(text);
  return m ? m.index : -1;
}

// Period/space format: headers are short Title-Case phrases followed by ". " and
// a capital/digit. Bodies are the prose between headers. Candidate headers are
// collected first, then sentence-fragment false headers are dropped so their
// text merges back into the preceding body.
function parsePeriodSegments(region) {
  const re =
    /(?:^|\.\s+)([A-Z][A-Za-z'’]*(?:\s+(?:[A-Z][A-Za-z'’]*|of|the|and|with|to|a|an|from|in|or))*)\.\s+(?=[A-Z0-9])/g;
  const heads = [];
  let m;
  while ((m = re.exec(region)) !== null) {
    const header = squish(m[1]);
    re.lastIndex = m.index + m[0].length;
    if (isFalseHeader(header)) continue;
    heads.push({ header, bodyStart: m.index + m[0].length, matchStart: m.index });
  }
  return sliceBodies(region, heads, true);
}

function sliceBodies(region, heads, keepTrailingPeriod) {
  const segs = [];
  for (let i = 0; i < heads.length; i++) {
    const cur = heads[i];
    const next = heads[i + 1];
    const end = next ? next.matchStart + (keepTrailingPeriod ? 1 : 0) : region.length;
    let body = squish(region.slice(cur.bodyStart, end));
    if (keepTrailingPeriod && body && !/[.!?]$/.test(body)) body += ".";
    segs.push({ header: cur.header, body });
  }
  return segs;
}

function parseSegments(region) {
  return parsePeriodSegments(region);
}

function parseAbilityIncreases(body) {
  const out = [];
  const seen = new Set();
  const add = (ability, bonus) => {
    if (seen.has(ability)) return;
    seen.add(ability);
    out.push({ ability, bonus });
  };
  // "Strength and Constitution scores each increase by 1"
  const pairRe = new RegExp(
    `(${ABIL_RE})\\s+and\\s+(?:your\\s+)?(${ABIL_RE})\\s+scores?\\s+(?:each\\s+)?increases?\\s+by\\s+(\\d+)`,
    "gi",
  );
  let pm;
  while ((pm = pairRe.exec(body)) !== null) {
    const bonus = parseInt(pm[3], 10);
    add(pm[1].toLowerCase(), bonus);
    add(pm[2].toLowerCase(), bonus);
  }
  // "your Charisma score increases by 2"
  const oneRe = new RegExp(`(${ABIL_RE})\\s+score\\s+increases?\\s+by\\s+(\\d+)`, "gi");
  let om;
  while ((om = oneRe.exec(body)) !== null) {
    add(om[1].toLowerCase(), parseInt(om[2], 10));
  }
  // Colon shorthand: "Constitution+2, Dexterity+1"
  const plusRe = new RegExp(`(${ABIL_RE})\\s*\\+\\s*(\\d+)`, "gi");
  let xm;
  while ((xm = plusRe.exec(body)) !== null) {
    add(xm[1].toLowerCase(), parseInt(xm[2], 10));
  }
  return out;
}

function parseSize(body) {
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  // Prefer the explicit declaration ("your size is Medium").
  const explicit = body.match(
    /your size is (tiny|small|medium|large|huge)(?:\s+or\s+(tiny|small|medium|large|huge))?/i,
  );
  if (explicit) {
    return explicit[2] ? `${cap(explicit[1])} or ${cap(explicit[2])}` : cap(explicit[1]);
  }
  const dual = body.match(
    /\b(tiny|small|medium|large|huge)\s+or\s+(tiny|small|medium|large|huge)\b/i,
  );
  if (dual) return `${cap(dual[1])} or ${cap(dual[2])}`;
  const one = body.match(/\b(tiny|small|medium|large|huge|gargantuan)\b/i);
  if (one) return cap(one[1]);
  return null;
}

function parseSpeed(body) {
  const patterns = [
    /\b(?:base\s+|basic\s+)?walking\s+speed\s+(?:is|of)\s+(\d+)/i,
    /walking\s+speed\s+increases?\s+to\s+(\d+)/i,
    /\bbase\s+speed\s+(?:is|of)\s+(\d+)/i,
    /\bspeed\s+(?:is|of)\s+(\d+)/i,
  ];
  for (const re of patterns) {
    const m = body.match(re);
    if (m) return parseInt(m[1], 10);
  }
  // Colon shorthand whose value sits directly in the body: "30 feet ...".
  const lead = body.match(/^\s*\(?\s*(\d+)\s*(?:feet|ft)\b/i);
  if (lead) return parseInt(lead[1], 10);
  return null;
}

// Removes the sentence that merely states the walking speed, keeping any other
// sentences (extra movement modes, flavor) so they are not lost.
function speedRemainder(body, walking) {
  const sentences = body.split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((s) => {
    const mentionsWalk =
      /\b(?:base\s+)?(?:walking\s+)?speed\b/i.test(s) &&
      new RegExp(`\\b${walking}\\b`).test(s);
    const mentionsOther = /\b(swim|climb|fly|burrow)\w*/i.test(s);
    return !(mentionsWalk && !mentionsOther);
  });
  return squish(kept.join(" "));
}

// True when a Size/Speed body is just the bare value with no extra flavor.
function isTrivialStat(body) {
  const residual = body
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STAT_STOP.has(w))
    .join("");
  return residual.length <= 10;
}

// Strips trait-section preamble and "{Name} Traits/Features" markers from lore.
function cleanLore(loreRaw, name) {
  let lore = squish(loreRaw);
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  lore = lore.replace(new RegExp(`\\b${esc}\\s+(Racial\\s+)?(Traits|Features)\\b`, "gi"), " ");
  // Remove "<Title-cased words> (Base/Racial) Traits/Features" section markers.
  lore = lore.replace(
    /\b[A-Z][\wÀ-ÿ'’]*(?:\s+[A-Z][\wÀ-ÿ'’]*)*\s+(?:Base\s+|Racial\s+)?(?:Traits|Features)\b/g,
    " ",
  );
  // Remove any sentence introducing the trait list.
  lore = lore.replace(/[^.!?]*\bfollowing\b[^.!?]*\btraits?\b[^.!?]*[.!?]/gi, " ");
  lore = lore.replace(/[^.!?]*\bbenefit from the following\b[^.!?]*[:.!?]/gi, " ");
  // Remove a dangling "Traits"/"Racial Traits"/"Features" marker token.
  lore = lore.replace(/\b(Racial\s+Traits|Traits|Features)\b\s*$/i, " ");
  return squish(lore);
}

// Splits cleaned lore into readable paragraphs by grouping sentences into
// chunks of three so a long blob does not render as a single wall of text.
function loreParagraphs(lore) {
  if (!lore) return [];
  const sentences = lore.match(/[^.!?]+[.!?]+(?:["'’”)]+)?/g) || [lore];
  if (sentences.length <= 4) return [squish(lore)];
  const out = [];
  for (let i = 0; i < sentences.length; i += 3) {
    out.push(squish(sentences.slice(i, i + 3).join(" ")));
  }
  return out.filter(Boolean);
}

function normalizeRace(entry) {
  const data = entry.data || {};
  // Skip entries already structured (hand-authored clean references).
  if (data.size || data.speed) return null;
  const text = preprocess(descToText(data.desc));
  if (!text) return null;

  const start = findTraitStart(text);
  if (start === -1) {
    // Labels lack delimiters, so traits can't be split into cards. Still recover
    // the summary stats from the raw text and keep the prose as lore.
    const out = { ...data };
    delete out.abilityScoreIncreases;
    delete out.abilityBonuses;
    delete out.traits;
    delete out.racialTraits;
    delete out.size;
    delete out.speed;
    const asiF = parseAbilityIncreases(text);
    const sizeM = text.match(/your size is (tiny|small|medium|large|huge)/i);
    const sizeF = sizeM ? sizeM[1].charAt(0).toUpperCase() + sizeM[1].slice(1).toLowerCase() : null;
    const speedF = parseSpeed(text);
    if (asiF.length) out.abilityScoreIncreases = asiF;
    if (sizeF) out.size = sizeF;
    if (speedF != null) out.speed = speedF;
    out.desc = loreParagraphs(cleanLore(text, entry.name));
    if (sizeF && speedF != null) out.summary = `${sizeF}, speed ${speedF} ft.`;
    else if (sizeF) out.summary = sizeF;
    else if (speedF != null) out.summary = `Speed ${speedF} ft.`;
    return out;
  }

  const loreRaw = text.slice(0, start);
  const region = text.slice(start);
  const segs = parseSegments(region);

  let size = null;
  let speed = null;
  let asi = [];
  const traits = [];

  for (const seg of segs) {
    const key = seg.header.toLowerCase();
    if (key.includes("ability score")) {
      const parsed = parseAbilityIncreases(seg.body);
      if (parsed.length) asi = parsed;
      else if (seg.body) traits.push({ name: seg.header, desc: seg.body }); // choice-based
      continue;
    }
    if (key.includes("size")) {
      const s = parseSize(seg.body);
      if (s) size = s;
      if (!s || !isTrivialStat(seg.body)) {
        traits.push({ name: seg.header, desc: seg.body });
      }
      continue;
    }
    if (key.includes("speed")) {
      const sp = parseSpeed(seg.body);
      if (sp != null) {
        speed = sp;
        const remainder = speedRemainder(seg.body, sp);
        if (remainder && !isTrivialStat(remainder)) {
          const name = /\b(swim|climb|fly|burrow)\w*/i.test(remainder)
            ? "Additional Movement"
            : seg.header;
          traits.push({ name, desc: remainder });
        }
      } else if (seg.body) {
        traits.push({ name: seg.header, desc: seg.body });
      }
      continue;
    }
    if (seg.body && seg.body.length > 1) {
      traits.push({ name: seg.header, desc: seg.body });
    } else if (seg.header) {
      traits.push(seg.header);
    }
  }

  // Safety net: if a Speed segment was missed (e.g. swallowed by a false
  // header), recover the value from the trait region without losing any text.
  if (speed == null) {
    const sp = parseSpeed(region);
    if (sp != null) speed = sp;
  }

  const out = { ...data };
  delete out.abilityScoreIncreases;
  delete out.abilityBonuses;
  delete out.traits;
  delete out.racialTraits;
  delete out.size;
  delete out.speed;

  if (asi.length) out.abilityScoreIncreases = asi;
  if (size) out.size = size;
  if (speed != null) out.speed = speed;
  if (traits.length) out.traits = traits;

  out.desc = loreParagraphs(cleanLore(loreRaw, entry.name));

  let summary;
  if (size && speed != null) summary = `${size}, speed ${speed} ft.`;
  else if (size) summary = size;
  else if (speed != null) summary = `Speed ${speed} ft.`;
  if (summary) out.summary = summary;

  return out;
}

function main() {
  const args = process.argv.slice(2);
  const dry = args.includes("--dry");
  const onlyArg = args.find((a) => a.startsWith("--only="));
  const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",")) : null;

  const races = JSON.parse(readFileSync(FILE, "utf8"));
  let changed = 0;
  for (const entry of races) {
    if (only && !only.has(entry.id)) continue;
    const next = normalizeRace(entry);
    if (next) {
      // `summary` is an entry-level subtitle ("Medium, speed 30 ft."), not a data
      // field — clean races store it at the top level, so mirror that convention.
      if (next.summary) {
        entry.summary = next.summary;
        delete next.summary;
      }
      entry.data = next;
      changed++;
    }
  }
  if (dry) {
    console.log(`[dry] would update ${changed} of ${races.length} races`);
  } else {
    writeFileSync(FILE, JSON.stringify(races, null, 2) + "\n");
    console.log(`updated ${changed} of ${races.length} races`);
  }
}

export { normalizeRace };

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
