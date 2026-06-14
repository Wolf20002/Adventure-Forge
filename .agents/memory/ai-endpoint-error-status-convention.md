---
name: AI endpoint error-status spec convention
description: Why the openapi spec for AI generator endpoints only documents success + a couple of error statuses, not every runtime status.
---

The AI generator endpoints (NPC, hooks, encounter, settlement, etc. in `artifacts/api-server/src/routes/ai.ts`) emit 403 (non-DM), 404 (missing/anti-enumeration), and 502 (`aiErrorResponse`) at runtime, but `lib/api-spec/openapi.yaml` intentionally documents only the happy path plus 400/401 for each.

**Why:** Every existing AI endpoint follows this — generate routes document 200/400/401, save routes 201/401, delete routes 204/404/401. The client handles all error bodies generically via `aiErrorMessage` (reads `data.error`), so the typed error union from codegen is not relied upon. A code reviewer may flag the missing 403/404/502 as a spec/codegen inconsistency; adding them to one new endpoint only would diverge from the convention.

**How to apply:** When adding a new AI generator endpoint, mirror the existing spec status set for consistency. If you want accurate error unions, do it as a cross-cutting refactor across ALL ai.ts endpoints, not piecemeal. Also keep response `size`/enum-ish fields as plain `string` in *response* schemas (only constrain them in *input* schemas) so a model echoing different casing doesn't trip a response Zod parse 500.
