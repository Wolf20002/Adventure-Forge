---
name: Stored-asset image URLs must be resolved
description: Any <img> rendering a stored asset path (portraitUrl, map/town images) must wrap it in resolveAssetUrl before use.
---

# Stored-asset image URLs must go through resolveAssetUrl

Stored asset paths in the vtt app are saved as bare `/objects/...` paths. They are
NOT directly loadable by the browser — they must be rewritten to the API storage
route. The helper `resolveAssetUrl(path)` (in
`artifacts/vtt/src/components/map/use-html-image.ts`) does this: it passes through
`http(s)://` URLs, rewrites `/objects/...` to `${base}api/storage/objects/...`, and
returns other paths unchanged.

**Rule:** Any new `<img>` (or background-image, canvas image, etc.) that renders a
stored asset URL such as `char.portraitUrl`, map images, or town/settlement art
MUST wrap the value in `resolveAssetUrl(...)`. Components that resolve internally
(e.g. `PortraitLightbox`) should receive the RAW path — do not double-resolve.

**Why:** Thumbnails repeatedly shipped broken because raw `/objects/...` paths were
rendered directly. The bug recurs because some render sites use the helper and new
ones silently forget it; nothing enforces it at the type level.

**How to apply:** When adding/reviewing any image render of a stored asset, grep for
`resolveAssetUrl` to confirm the value is wrapped exactly once across the path from
data source to `<img src>`.
