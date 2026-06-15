---
name: pdf-parse in the esbuild-bundled Node api-server
description: Why pdf-parse needs a dynamic-import + DOMMatrix polyfill in this server, and how it must be wired
---

# Using pdf-parse (or any pdf.js-based lib) in artifacts/api-server

`pdf-parse` v2 bundles pdf.js, whose canvas module evaluates browser globals
(`DOMMatrix`, `ImageData`, `Path2D`) at **module-load time**. In Node those are
undefined, so a plain `import "pdf-parse"` crashes the whole server at startup
with `ReferenceError: DOMMatrix is not defined`.

**The rule:** never statically import a pdf.js-based library here. Instead:
1. Add `@napi-rs/canvas` as a dep of the artifact (it provides the three globals).
2. Externalize `pdf-parse` + `@napi-rs/canvas` in `build.mjs`'s esbuild `external` array.
3. Lazily, inside the code path: `await import("@napi-rs/canvas")`, assign the
   globals onto `globalThis`, THEN `await import("pdf-parse")`.

**Why all three are required:** ESM hoists static/external imports above any
inline polyfill code, so ordering only holds with a *dynamic* import. And
pdf-parse's own `require("@napi-rs/canvas")` resolves from the pnpm store (where
it isn't linked) and fails — so we must set the globals ourselves from our dep
before pdf.js loads. **Why:** discovered the hard way; partial fixes (install
only, or externalize only) still crash at boot.
