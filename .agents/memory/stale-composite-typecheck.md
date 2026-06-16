---
name: Stale composite declarations break vtt typecheck
description: Why `tsc -p` in artifacts/* reports missing exports from @workspace/* libs even when the source has them, and how to fix.
---

When `pnpm --filter @workspace/vtt run typecheck` (`tsc -p tsconfig.json --noEmit`) reports
`'"@workspace/api-client-react"' has no exported member named 'X'` for symbols that DO exist in
`lib/api-client-react/src/generated/*.ts`, the cause is a **stale declaration build**, not a code error.

The lib packages (e.g. `lib/api-client-react`) are TypeScript `composite` projects with
`emitDeclarationOnly` + `outDir: dist`. The artifacts reference them via `references` in tsconfig.
After a merge regenerates the lib's source (orval codegen) without rebuilding its `dist/*.d.ts`,
consuming projects resolve the OLD declarations and report newer symbols as missing. Cascading
`TS7006 implicitly any` errors in the consumer are downstream of the missing-type imports.

**Why:** project-reference resolution reads the referenced project's emitted `.d.ts`, which can lag the source.

**How to apply:** rebuild the lib declarations, then re-typecheck:
`pnpm exec tsc -b lib/api-client-react/tsconfig.json --force` (deleting stale `.tsbuildinfo` first if needed),
then re-run the artifact typecheck. This is reconciliation, not an API/schema change.

**Persisting the fix across merges:** lib `dist/` and `*.tsbuildinfo` are gitignored, and the orval
generated *source* is usually already committed/correct — so a build break from stale declarations
produces NO committable diff. The durable fix lives in `scripts/post-merge.sh`: it must run
`pnpm run typecheck:libs` (rebuild declarations) and `rm -rf artifacts/*/node_modules/.vite` (drop
stale Vite pre-bundles missing new exports) after each merge, or the next codegen-touching merge
re-blanks the app. A bare `pnpm run build` also fails at the vite-build step needing BASE_PATH/PORT
(provided by workflows at runtime) — that's expected, not the puzzle/typecheck break.
