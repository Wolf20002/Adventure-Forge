---
name: Stored-asset image loading must be authenticated
description: Private /objects/... assets are auth-gated; render them via AssetImage / useAssetUrl (auth fetch -> blob URL), not raw <img src=resolveAssetUrl(...)>.
---

# Stored-asset images must load with the user's auth attached

Stored asset paths in the vtt app are saved as bare `/objects/...` paths. They
are served by the **auth-gated** API route `GET /api/storage/objects/*`, which
rejects any request without the Clerk bearer token (401). A native `<img>` load
or the canvas `new Image()` loader cannot carry that token, so rendering the
plain storage URL fails for every private asset.

**The mechanism (in `artifacts/vtt/src/components/map/use-html-image.ts`):**
- `resolveAssetUrl(path)` — passes through `http(s)://`, rewrites `/objects/...`
  to `${base}api/storage/objects/...`, returns other paths unchanged. This is
  only the URL; it does NOT attach auth.
- `fetchAuthedAssetUrl(path)` — fetches the resolved private URL with
  `Authorization: Bearer <token>` (token from `getAuthToken()` exported by
  `@workspace/api-client-react`), converts the response to an object/blob URL,
  and caches it per path (object URLs are never revoked — reused page-wide).
- `useAssetUrl(path)` — hook returning a browser-usable URL: blob URL for
  private `/objects/...`, synchronous passthrough for everything else.
- `useHtmlImage(path)` — canvas loader; resolves through `useAssetUrl` and only
  sets `crossOrigin="anonymous"` for remote `http(s)` assets (blob URLs are
  same-origin, so the canvas is not tainted).

**Rule:** Any `<img>` (or background-image) rendering a stored asset must use the
`<AssetImage src={rawPath} .../>` component (`artifacts/vtt/src/components/asset-image.tsx`)
or `useAssetUrl`. Pass the RAW `/objects/...` path — AssetImage / useAssetUrl /
PortraitLightbox resolve internally; do not pre-resolve or double-resolve. For
canvas images use `useHtmlImage`.

**Why:** Generated town art, battle maps, portraits, and token avatars rendered
as broken thumbnails because raw storage URLs 401'd. The bug recurs because new
render sites silently use a plain `<img>`; nothing enforces it at the type level.

**How to apply:** When adding/reviewing any stored-asset image, confirm it goes
through `AssetImage`/`useAssetUrl`/`useHtmlImage` exactly once. `getAuthToken()`
relies on `setAuthTokenGetter` being wired (done in `App.tsx`'s `ApiAuthTokenSync`).
The api-client is a project-reference package — after changing its exports, run
`tsc --build` in `lib/api-client-react` so the `dist` `.d.ts` regenerates.
