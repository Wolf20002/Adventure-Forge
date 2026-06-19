---
name: TS project references in monorepo
description: Why a shared-lib type edit appears not to take effect during app typechecks, and how to fix it.
---

This pnpm monorepo wires artifacts (e.g. `@workspace/api-server`) to shared libs
(`lib/db`, `lib/api-zod`, etc.) via TypeScript **project references** in each
artifact's `tsconfig.json`. Libs are `composite` and emit declaration files.

**The rule:** after editing a type in a shared lib's source, an app-level
typecheck (`pnpm --filter <app> run typecheck`, which runs `tsc -p`) still reads
the lib's previously *built* `.d.ts`, not its source. So the edit appears to have
no effect and you get stale type errors.

**How to apply:** run `pnpm run typecheck:libs` (which is `tsc --build`) to rebuild
the lib declaration outputs first, then re-run the app typecheck. The root
`pnpm run typecheck` already chains libs-then-apps in the right order.

**Why:** project references resolve cross-package imports through the referenced
project's emitted declarations; a single-project `tsc -p --noEmit` does not rebuild
referenced projects.
