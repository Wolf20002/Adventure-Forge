---
name: Spurious opengraph.jpg diff
description: Why artifacts/vtt/public/opengraph.jpg shows up as modified in git without anyone editing it
---

`artifacts/vtt/public/opengraph.jpg` frequently appears as a modified file in `git status` even when no one touched it.

**Why:** The vite dev tooling (replit-cartographer / image handling) re-encodes the file when the vtt dev server starts, producing a byte-different-but-visually-identical image (~tens of bytes smaller). Its mtime lines up with the vtt workflow restart, not with any source edit.

**How to apply:** Treat this as noise. Do not include it in a task's commit/diff. Restore it to HEAD with a read-only `git show HEAD:artifacts/vtt/public/opengraph.jpg > artifacts/vtt/public/opengraph.jpg` (avoids destructive git restore/checkout). If a code review flags it as an "unrelated change," this is the explanation.
