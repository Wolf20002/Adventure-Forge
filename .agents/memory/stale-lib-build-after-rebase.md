---
name: Stale compiled libs cause phantom tsc errors after rebase
description: After a vtt rebase, missing generated-client members in tsc can be stale dist .d.ts, not real source loss — rebuild libs.
---

After rebasing the vtt branch, `tsc -p artifacts/vtt` can report missing
members from `@workspace/api-client-react` (e.g. a hook or a schema field that
the openapi.yaml clearly defines). This is usually NOT lost source from the
merge — the generated client source in `lib/api-client-react/src/generated`
matches HEAD — but the *compiled* declaration output the artifact consumes is
stale.

**Why:** vtt consumes the libs via their built `.d.ts` (project references /
workspace build outputs), not their `src`. A rebase updates source but doesn't
rebuild lib outputs.

**How to apply:** Regenerate + rebuild the libs before trusting tsc. Either
`pnpm --filter @workspace/api-spec run codegen` (orval + `tsc --build` for
libs) or just `runPostMergeSetup()` (it runs `typecheck:libs` = `tsc --build`).
Confirm with `git status lib/` showing no diff — if clean, the source was fine
and only the build was stale.
