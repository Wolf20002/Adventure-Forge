---
name: Character build validation pool & class-granted choices
description: Server build validation must match the builder's option sources and enforce class-granted (non-chosen) proficiencies
---

# Validation pool parity

The compendium API serves the user's homebrew entries concatenated with SRD
entries, and the builder offers that combined pool. Therefore server-side
`validateBuild` must validate spells, subraces, subclasses, and feats against the
**same merged pool** (SRD + the user's homebrew), not SRD alone.

**Why:** Validating against SRD-only rejects a player who legally picked a
homebrew spell/subrace/subclass/feat that the builder presented — a real
divergence between what the UI offers and what the server accepts.

**How to apply:** `validateBuild(build, pools?)` takes an optional `EntryPools`
(homebrew entries by category). The characters route loads the user's homebrew
compendium rows and passes them in on both create and update. Lookups use a
`mergedEntries(category, pools)` helper.

# Class-granted vs. chosen proficiencies

- **Saving throws** are granted by the class and are NOT a free choice. Validate
  that the stored `savingThrowProficiencies` set equals the class's fixed saves;
  reject extras (a client could otherwise inject saves to inflate derived saving
  throws, which `computeDerived` trusts).
- **Feats** are taken in place of an Ability Score Improvement. Cap feat count by
  the number of ASI opportunities a single-class character has at the current
  level (`asiLevels(class).filter(l => l <= level).length`), and require each feat
  to be a known SRD/homebrew feat.

# Feat mechanical effects (scope note)

The SRD contains only one feat (Grappler), which has no numeric stat effect, and
there is no structured "feat effects" schema on compendium entries. So there is
nothing for the derived-stats engine to auto-apply for SRD feats. A generic
homebrew feat-effects engine is a separate, larger feature — treat it as a
follow-up rather than part of a rules-accurate SRD builder.
