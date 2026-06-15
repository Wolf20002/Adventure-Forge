---
name: Dual-mode generator entities
description: How DM-generator content can belong to a session or to a user's personal library
---

DM-generated content (NPCs, adventure hooks, settlements, game maps, map tokens,
encounters) in the Realms VTT can live in two scopes at once:

- **Session-scoped**: `sessionId` set, surfaced in the in-session AI Tools tab.
- **Owner-scoped (personal library)**: `sessionId` null + `ownerUserId` set,
  surfaced in the session-free DM Tools page (`/dm-tools`).

**Why:** the personal library was added as a purely additive feature so DMs can
prep content without an active session. Both scopes share the same tables and the
same generator/art helpers; only the persistence target and the auth check differ
(session membership vs. owner match).

**How to apply:**
- When adding a new generator entity, make `sessionId` nullable and add nullable
  `ownerUserId`; never assume one is set without checking the other.
- Session helpers that take a sessionId must tolerate `null` (guard before use).
- Keep the two route surfaces separate (session routes vs. `routes/library.ts`);
  do not merge them — the in-session behavior must stay unchanged.
- DB schema changes use drizzle-kit `push-force`, not migrations.
