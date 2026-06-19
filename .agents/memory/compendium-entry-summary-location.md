---
name: Compendium entry summary location
description: Where the one-line subtitle ("Medium, speed 30 ft.") must live on a compendium entry.
---

The compendium card subtitle is read from the **top-level** `entry.summary`, NOT `entry.data.summary`. The detail renderer (`entry-detail.tsx`) explicitly skips `data.summary` in `GenericDetail`, so a summary written into `data` renders nowhere.

**Why:** Already-clean races (e.g. aasimar) store `summary` at the entry top level alongside `id/name/category/source`; only `size/speed/abilityScoreIncreases/traits/desc` live under `data`. A normalizer that puts the subtitle under `data` silently produces blank subtitles.

**How to apply:** When normalizing generated SRD JSON, set `entry.summary` (top level) for the subtitle and keep structured mechanics under `entry.data`. Equipment uses the same convention (top-level `summary` like "Adventuring Gear"; `itemType` etc. under `data`).
