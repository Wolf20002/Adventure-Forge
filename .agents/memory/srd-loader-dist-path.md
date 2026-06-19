---
name: SRD compendium loader path resolution
description: Why the api-server SRD/compendium data loader only works in the dist layout, not from src
---

The api-server bundled compendium loader (`src/lib/dnd/srd/index.ts`) resolves its
data directory as `dirname(import.meta.url) + "/srd"`. The JSON data files
(`<category>.json`, `<category>.generated.json`) live IN `src/lib/dnd/srd/` itself,
NOT in a `srd/` subdirectory there. `build.mjs` copies the whole `srd/` dir to
`dist/srd`, so the `+ "/srd"` path only resolves correctly against the compiled
`dist` layout (where `index.mjs` is at `dist/` and data sits at `dist/srd/`).

**Why:** Running the loader directly from `src` (e.g. a tsx scratch script importing
`index.ts`) makes it look for `src/lib/dnd/srd/srd/*.json`, which does not exist, so
every `get*Entries()` returns `[]` — a false negative, not a real bug.

**How to apply:** To verify loader/data counts, run `pnpm --filter @workspace/api-server run build`
first and read the JSON straight from `dist/srd/`, or hit the running server's
endpoints. Don't conclude the data is missing just because an in-`src` import returns 0.

**Offline engine verification (no auth, no AI cost):** reference endpoints require Clerk
auth (no dev bypass) so curl returns Unauthorized. To unit-test the loader/rules/validation
engine directly, bundle a temp `_verify.mts` with `./node_modules/.bin/esbuild` then `node`
it. The bundle resolves data via `dirname(import.meta.url)+"/srd"` relative to the bundle
location, so symlink `ln -sfn src/lib/dnd/srd srd` at the package root first; remove the
symlink + temp files after. This lets you assert build validity / stat math without the server.
