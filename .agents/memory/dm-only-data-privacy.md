---
name: DM-only data privacy
description: DM-only map data (annotations, hidden tokens, fog) must be redacted server-side, not just hidden in the UI.
---

# DM-only data must be redacted server-side

Any data that is "DM-only" in this VTT (map annotations layer, hidden tokens, fog-of-war reveals) must be filtered out of API responses for non-DM session members. Hiding it only in the frontend (`isDM && ...` render guards) is NOT sufficient — players can read the raw API payload directly.

**Why:** A code review rejected Task #2 because `toApiMap` always serialized `annotations`, and the member-gated GET map endpoints returned them to every session member. The frontend hid them, but the data still shipped to player clients.

**How to apply:** The role-aware mapper `toApiMap(row, tokens, isDm)` returns `annotations: []` when `isDm` is false. Read endpoints compute `isDm = session.dmUserId === userId` and pass it; DM-gated write endpoints (POST/PATCH) can use the default. The `map:update` socket event intentionally carries only `{ sessionId, mapId }` (no map content) so clients refetch through the redacting GET. Keep that pattern: never broadcast DM-only map content over sockets — signal invalidation and let the role-aware GET redact.
