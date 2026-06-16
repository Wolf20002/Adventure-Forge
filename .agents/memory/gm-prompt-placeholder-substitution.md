---
name: GM prompt placeholder substitution
description: How to interpolate dynamic values into gm.ts AI system prompts without corrupting the JSON-shape contract.
---

When a gm.ts generator system prompt embeds both (a) the exact JSON output shape (e.g. `{"dieSize":integer,...}`) and (b) instructions that need a runtime value spliced in, do NOT do a blind global `String.replace(/fieldName/g, value)` using the field's own name as the token.

**Why:** A global replace of `dieSize` rewrote the JSON-shape line `"dieSize":integer` into `"12":integer`, instructing the model to emit a field literally named `12`. The generate route then `Generate<Op>Response.parse(...)` failed (missing `dieSize`) and returned 400 — the whole generator broke, but only at runtime (typecheck/codegen pass clean).

**How to apply:** Use a distinct placeholder token that never appears in the JSON shape (e.g. `{DIE_SIZE}`) and replace that. Keep the literal JSON field name untouched. Better yet, pass the value only in the user message and reference it generically in the system text. Any generator whose response is zod-parsed before returning will 400 on shape drift, so always e2e-test the generate path, not just typecheck.
