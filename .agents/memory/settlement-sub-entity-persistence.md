---
name: Settlement sub-entity persistence (NPCs / locations)
description: Where to wire "generate once, persist, never regenerate" features for settlement sub-entities in the VTT artifact.
---

# Settlement sub-entity persistence

When adding a "generate detail once, save it, never regenerate" feature for a
settlement sub-entity (NPC stat block, location write-up, etc.), the canonical
pattern lives in the NPC-details flow. Mirror it end-to-end.

**Touch points (all required):**
- Optional nullable `details` field on the sub-entity type in the DB schema
  (jsonb column — no migration needed for a type-only field).
- OpenAPI: add `details` to the sub-entity schema AND a persisting POST endpoint
  scoped by `{settlementId}/.../{index}/details`; regenerate api-zod +
  api-client-react with the api-spec codegen.
- Server route mirrors the NPC-details route: dual ownership check (library
  `ownerUserId` OR session DM via `loadDmSession`), index bounds check,
  short-circuit returning the unchanged settlement when `details` already set,
  else generate + write into the array + return updated settlement.

**Two parallel frontend components must BOTH be updated** — this is the easy
miss:
- Session: `SettlementDetails` in `ai-tools-panel.tsx`.
- Library: `LibrarySettlementDetails` in `dm-tools-panel.tsx` (uses a
  `settlementId` prop and `getListLibrarySettlementsQueryKey()`).
Each prefers saved `details` (no AI call) and only calls the persisting
endpoint on first expand for saved settlements, falling back to the stateless
generator for unsaved drafts.

**Gotcha:** `GeneratedSettlement` is a hand-maintained LOCAL type in
`ai-tools-panel.tsx`, not the generated api type. Adding a persisted field to a
settlement sub-entity requires updating this local type too, or the frontend
typecheck fails.

**Why:** Forgetting the library component (`dm-tools-panel.tsx`) makes library
settlements silently keep regenerating on every expand even though session
settlements work — caught only in code review, not typecheck.
