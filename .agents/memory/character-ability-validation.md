---
name: Character ability-score validation
description: When the standard-array/point-buy reconstruction check applies vs. when to skip it
---

# Ability-score method validation

The server validates `standard-array` / `point-buy` by subtracting racial+subrace
bonuses from the stored FINAL scores to reconstruct base scores, then checking the
base matches the array / fits the point-buy budget (base must be 8-15).

**Rule:** This reconstruction check is only valid at character creation (level 1,
no ASIs/feats applied yet).

**Why:** Ability Score Improvements and feats legitimately raise final scores above
`base + racial`, so the reconstructed "base" no longer matches the standard array
or point-buy budget. Running the check on a leveled-up character produces false
validation errors and blocks legal level-ups.

**How to apply:** On the level-up / update path (PATCH characters), pass
`abilityScoreMethod: null` (manual) into `validateBuild` so only the 1-20 range
check runs, while still enforcing skills, subclass level-gating, and spell legality.
Keep the full method check on the create path only.
