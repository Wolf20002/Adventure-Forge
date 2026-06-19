import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FILE = join(__dirname, "..", "src", "lib", "dnd", "srd", "equipment.generated.json");

// Inline stat labels we lift into structured fields. Each value pattern is kept
// tight so we only ever strip the fragment we actually captured (no prose loss).
const COST_RE = /\bCost\s*:\s*([\d,]+\s*(?:pp|gp|ep|sp|cp))/i;
const WEIGHT_RE = /\bWeight\s*:\s*([\d.]+(?:\s*(?:lb\.?s?|pounds?))?)/i;
const DAMAGE_RE = /\bDamage\s*:\s*(\d+d\d+(?:\s*\+\s*\d+)?)/i;
const DAMAGE_TYPE_RE = /\bDamage\s*Type\s*:\s*([A-Za-z]+)/i;
const RANGE_RE = /\bRange\s*:\s*(\d+(?:\s*\/\s*\d+)?)/i;
const PROPERTIES_RE =
  /\bProperties\s*:\s*([A-Za-z][A-Za-z ,'\-()]*?)(?=\s+(?:Cost|Weight|Damage(?:\s*Type)?|Range|Armor\s*Class|AC)\s*:|\s*\.|$)/i;
const AC_RE =
  /\b(?:Armor\s*Class|AC)\s*:\s*(\d+(?:\s*\+\s*[A-Za-z][A-Za-z .]*?)?)(?=\s+(?:Cost|Weight|Damage(?:\s*Type)?|Range|Properties)\s*:|\s*\.|$)/i;

function tidy(s) {
  return s
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;])/g, "$1")
    .replace(/\.\s*\.(\s*\.)*/g, ".")
    .trim();
}

function normalizeEquipment(entry) {
  const data = entry.data;
  if (!data || data.itemType) return null; // leave already-structured entries alone

  const paras = Array.isArray(data.desc)
    ? data.desc.filter((p) => typeof p === "string")
    : typeof data.desc === "string"
      ? [data.desc]
      : [];
  let text = paras.join("\n\n");

  // Drop a leading duplicate of the item name ("Airship Cost: ..." -> "Cost: ...").
  const nameRe = new RegExp(
    "^\\s*" + entry.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s+",
    "i",
  );
  text = text.replace(nameRe, "");

  const out = { ...data };
  out.itemType = entry.summary || "Adventuring Gear";

  const grab = (re, key, transform) => {
    const m = text.match(re);
    if (!m) return;
    const v = transform ? transform(m[1]) : m[1].trim();
    if (v) out[key] = v;
    text = text.replace(m[0], " "); // strip only the captured fragment
  };

  // Order matters: "Damage Type" before "Damage" so the longer label wins.
  grab(DAMAGE_TYPE_RE, "damageType");
  grab(DAMAGE_RE, "damage");
  grab(PROPERTIES_RE, "properties");
  grab(AC_RE, "armorClass");
  grab(RANGE_RE, "range");
  grab(WEIGHT_RE, "weight");
  grab(COST_RE, "cost");

  const cleaned = tidy(text);
  out.desc = cleaned ? [cleaned] : [];

  return out;
}

function main() {
  const args = process.argv.slice(2);
  const dry = args.includes("--dry");
  const onlyArg = args.find((a) => a.startsWith("--only="));
  const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",")) : null;

  const items = JSON.parse(readFileSync(FILE, "utf8"));
  let changed = 0;
  for (const entry of items) {
    if (only && !only.has(entry.id)) continue;
    const next = normalizeEquipment(entry);
    if (next) {
      entry.data = next;
      changed++;
    }
  }
  if (dry) {
    console.log(`[dry] would update ${changed} of ${items.length} equipment entries`);
  } else {
    writeFileSync(FILE, JSON.stringify(items, null, 2) + "\n");
    console.log(`updated ${changed} of ${items.length} equipment entries`);
  }
}

export { normalizeEquipment };

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
