---
name: Compendium list pagination
description: How the compendium list endpoint paginates without breaking callers
---
The `GET /api/compendium/:category` list endpoint stays a **bare JSON array** of entries. Pagination is via optional `limit` (min 1) and `offset` (min 0) query params; omitting `limit` returns the full filtered list.

**Why:** `useListCompendium` (and the raw `listCompendium` fetcher) is consumed by ~6 frontend call sites (character creator, spells step, level-up dialog, library generators, map board, plus the Library page) that expect a plain array for dropdowns/selection. Switching to a `{items,total}` envelope would break all of them, and `customFetch` discards response headers so an `X-Total-Count` header isn't readable on the client.

**How to apply:** Slice server-side after filter+sort in `routes/compendium.ts`. The Library page (`pages/compendium.tsx`) drives infinite scroll with TanStack `useInfiniteQuery` (PAGE_SIZE=60) + an IntersectionObserver sentinel; it detects "last page" when a page returns fewer than PAGE_SIZE items (no total needed). Count shows "{loaded}{+ if hasNextPage} entries". Query key is `[...getListCompendiumQueryKey(category, params), "infinite"]` so prefix-based invalidation by `getListCompendiumQueryKey(category)` still matches.
