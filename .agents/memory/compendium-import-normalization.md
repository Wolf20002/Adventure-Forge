---
name: Compendium import normalization
description: Why imported/homebrew compendium data must be normalized to canonical shapes, and where that happens.
---

# Compendium import normalization

Imported (AI-extracted) and hand-created homebrew compendium entries store their
fields in a JSONB `data` blob, but the rest of the app reads canonical
per-category field names. If they don't match, the entry exists but is invisible
or inert (e.g. an imported subrace never appears in the character creator).

There is a single shared, pure, idempotent normalizer that reconciles `data` to
the canonical shape. It is applied at EVERY write path AND at BOTH homebrew read
paths.

**Why both write and read:** writing keeps new rows canonical; normalizing at
read time also fixes rows imported *before* the normalizer existed, with no DB
migration (drizzle push does not transform JSONB row data anyway). The function
is idempotent, so applying it twice is safe.

**How to apply / what future work must respect:**
- Canonical consumer expectations that bite: subraces link to their parent via
  `data.race` and apply `data.abilityBonuses` + `data.racialTraits`; subclasses
  link via `data.class`; reference races read `abilityScoreIncreases`/`traits`.
  The character builder currently applies subrace ability bonuses only (traits
  are descriptive, not mechanically applied).
- If you add a new compendium consumer field convention, or a new write path
  into the compendium table, route it through the normalizer or the mismatch
  bug returns.
- Parent links are inferred from the entry's own text (known race/class names
  from referenceData + SRD). Use alnum+hyphen match boundaries so a bare race
  like `Elf` does NOT match inside `Half-Elf`; prefer name+summary over the long
  description; leave the link unset when the match is ambiguous rather than
  guessing.
- Spells/monsters/magic-items already "just work" because the compendium read
  mapper lifts `data.{level,school,classes,challengeRating,monsterType,rarity}`
  to top-level entry fields that those consumers/filters read.
