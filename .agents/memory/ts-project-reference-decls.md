---
name: TS project-reference declaration rebuilds
description: Why api-server typecheck fails with "no exported member" after editing shared lib schemas/types
---

In this pnpm monorepo, artifacts (e.g. `artifacts/api-server`) consume shared libs
(`@workspace/db`, `@workspace/api-zod`) via TypeScript **project references**. Even though
each lib's `package.json` `exports` points at `./src/index.ts`, `tsc` resolves the imported
types through the referenced project's emitted **declaration output** (`dist/*.d.ts`,
`composite` + `emitDeclarationOnly`).

**Symptom:** after adding new tables to `lib/db/src/schema` or regenerating api-zod, the
consumer typecheck fails with `Module '"@workspace/db"' has no exported member 'fooTable'`
even though the source clearly exports it. The `dist` declarations are stale.

**Fix:** rebuild the referenced project's declarations before the consumer typecheck:
`pnpm --filter @workspace/db exec tsc` (and `--filter @workspace/api-zod exec tsc`).

**Why:** the dev workflow uses esbuild (`build.mjs`) which bundles from source and works at
runtime regardless, so the stale-declaration problem only surfaces in `tsc --noEmit`
typechecks, not at runtime — easy to miss.

**How to apply:** any time you change a shared lib's public surface (schema tables, exported
types, codegen output), rebuild that lib's `.d.ts` before running a consumer typecheck.
