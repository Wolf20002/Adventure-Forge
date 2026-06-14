---
name: AI image generation is square-only
description: generateImageBuffer from integrations-openai-ai-server only accepts square sizes
---

`generateImageBuffer(prompt, size)` (lib/integrations-openai-ai-server) only accepts square sizes: `"256x256" | "512x512" | "1024x1024"` (default 1024x1024). There is no widescreen/landscape option.

**Why:** The underlying image model used by the Replit AI proxy only emits square images.

**How to apply:** When generating art for non-square targets (e.g. a wide battle-map background sized cols*64 × rows*64), generate at `"1024x1024"` and let the consumer stretch/fit it to the target dimensions. Do not pass arbitrary `WxH` strings — they will be rejected.
