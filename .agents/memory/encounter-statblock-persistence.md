---
name: Encounter stat-block vs loot persistence
description: What is stored vs re-derived for library encounters (monster stat blocks, dropped loot)
---

# Encounter stat blocks are derived, loot is stored

Generated encounters carry full monster stat blocks and a "dropped loot" section.

- **Stat blocks are NEVER persisted.** They are re-derived from the SRD monster
  compendium by name on every view, via `attachStatBlocks(monsters)` in
  `lib/dnd/statblocks.ts` (used by `toApiEncounter` and both generate routes).
  The saved-encounter row stores only the monster reference (name/CR/count).
  Unmatched names get `statBlock: null` so the UI shows a "no stat block found"
  note instead of failing.
- **Loot IS persisted** as a `loot` jsonb column on `library_encounters`
  (`EncounterLoot` = coins/items/magicItem). The save route strips any
  incoming `statBlock` from monsters before insert.

**Why:** stat blocks are large, fully reproducible from SRD by name, and would
go stale; loot is AI-generated per-encounter and cannot be reproduced.

**How to apply:** when touching encounter shapes, keep `statBlock` out of
storage and out of `EncounterSaveInput` persistence; only re-derive on read.
Monster-name matching is case-insensitive with a trailing-"s" singular fallback,
so the encounter prompt must ask for exact singular SRD names.
