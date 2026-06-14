---
name: Contract-driven codegen flow (VTT)
description: How to extend the API contract and regenerate clients in this pnpm monorepo, plus the typecheck command quirk.
---

# Contract-driven codegen flow

The api-server response shapes are driven by the OpenAPI contract, not hand-written.
To add/extend a response field (e.g. a new `CharacterDerived` sub-object):

1. Edit `lib/api-spec/openapi.yaml` (add schemas + reference them).
2. Run `pnpm --filter @workspace/api-spec run codegen` — this runs orval (regenerates
   `@workspace/api-zod` validators and `@workspace/api-client-react` hooks/types) **and**
   `pnpm -w run typecheck:libs`. One command does both generation and lib typecheck.
3. Update the server compute/mapping layer (`lib/dnd/rules.ts`, `lib/dnd/mappers.ts`) so the
   runtime payload matches the new contract.
4. Frontend reads the new fields off the generated types automatically.

**Why:** the generated `@workspace/api-zod` schema validates outgoing responses, so contract,
rules engine, and mapper must stay in lockstep or responses fail validation at runtime.

## Typecheck command quirk
Do NOT run `tsc -b --noEmit` on an artifact — it errors `TS6310: Referenced project may not
disable emit` because referenced project-reference libs need emit. Instead use the package's
own script: `pnpm --filter @workspace/vtt run typecheck` (which is `tsc -p tsconfig.json --noEmit`).
For api-server: `pnpm --filter @workspace/api-server exec tsc -p tsconfig.json --noEmit`.
