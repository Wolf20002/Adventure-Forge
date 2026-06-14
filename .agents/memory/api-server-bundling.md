---
name: api-server bundling & runtime asset paths
description: How the Realms api-server is built/run and why import.meta.url resolves to dist/, affecting static-asset loaders.
---

The `@workspace/api-server` dev workflow runs `pnpm run build && pnpm run start`,
where build = esbuild bundling everything into a single `dist/index.mjs`, and
start = `node dist/index.mjs`.

**Rule:** Any module under `src/**` that uses `import.meta.url` to locate sibling
files resolves at runtime to the **dist/** directory (the bundle location), NOT
its original `src/` path. So a loader written in `src/lib/dnd/srd/index.ts` doing
`path.join(dirname(fileURLToPath(import.meta.url)), "srd")` correctly points to
`dist/srd` at runtime, because the source location collapses into the bundle.

**Why:** This tripped up a code review, which flagged the SRD loader path as a
"double srd/srd" bug assuming the file stays at its src path. It does not — the
bundle's import.meta.url is dist/index.mjs. `build.mjs` copies the SRD JSON to
`dist/srd`, matching the loader.

**How to apply:** When adding static data/assets the bundled server reads at
runtime, copy them into `dist/<name>` in `build.mjs` and resolve relative to the
bundle (import.meta.url -> dist/). Do not assume src-relative paths persist.
Verify with an e2e/endpoint check rather than trusting static path reasoning.
