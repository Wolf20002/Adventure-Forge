---
name: Compendium bulk-import into the Original pool
description: How to fold large external D&D JSON into the app-wide *.generated.json pool, and the non-obvious shape/verification gotchas.
---

# Bulk-importing into the Original compendium pool

The app-wide pool served by `getOfficialEntries` = SRD `<cat>.json` + `<cat>.generated.json`
(tagged `source:"original"`), de-duplicated **by id** (SRD wins). To add data-only content,
append entries to `<cat>.generated.json` under `artifacts/api-server/src/lib/dnd/srd/`.

## Entry shape (must match)
- Facet fields go **top-level** on each entry: `level, school, classes, challengeRating,
  monsterType, rarity, summary`. `filterEntries` / `getOfficialFacets` read these top-level;
  if you only nest them in `data`, filters and facet chips break.
- Category-specific detail fields live in `data`, because the detail renderer
  (`vtt/src/components/compendium/entry-detail.tsx`) reads them from `data` per category.

## Renderer gotcha — monsters
`MonsterDetail` renders only named-entry sections (`specialAbilities`, `actions`,
`legendaryActions`) and structured stat fields — it does **NOT** render a raw `data.desc`.
For prose-only monsters, carry the lore as `data.specialAbilities = [{name:"Description", desc}]`
or it will not be visible. Spells/races/classes/items DO render `data.desc` (Spell/Generic detail).

## IDs
Generated ids must be globally unique **within a category**. `getOfficialEntries` only drops a
generated entry whose id collides with an SRD id — two generated entries with the same id BOTH
load. Seed a taken-id set with all SRD + existing-generated ids and suffix `-2/-3` on collision.

## Dedup
Reject only exact word-for-word dupes: key = `normalizedName + "\u0000" + compendiumFingerprint(cat,name,data,summary)`.
Reuse `compendiumFingerprint` from `src/lib/import/normalize.ts` (it merges summary→data, then
`normalizeCompendiumData`, then `canonicalFingerprint`). Seed the seen-set from existing SRD +
generated so re-runs are idempotent; also collapse within-batch dupes.

## Running one-off scripts
`tsx` is NOT installed. Reuse the TS helpers by esbuild-bundling `normalize.ts` to a temp `.mjs`
(esbuild 0.27.x is present, Node 24). `import type` lines (e.g. `@workspace/db`) are dropped by
esbuild, and `referenceData`/`srd` have no `@workspace/db` value imports, so the bundle is safe.
Build the existing-content dedup index from the **raw JSON files** — do NOT call
`getOfficialEntries` from a bundled/`src` context (its `SRD_DIR` resolves to `<moduledir>/srd`,
i.e. only correct under `dist/`).

## Verification (auth wall)
`/api/compendium/*` and `/api/reference/*` are Clerk-gated → curl returns `{"error":"Unauthorized"}`,
and the browser preview shows the landing page unless signed in. Verify the served pool instead by
replicating the loader against `dist/srd`: read `<cat>.json` + `<cat>.generated.json`, dedup by id,
count. Rebuild+restart the api-server workflow first (its dev script runs build, which copies
`src/lib/dnd/srd` → `dist/srd`).
