---
name: R3F / WebGL in the screenshot sandbox
description: Why 3D (three.js / react-three-fiber) cannot be screenshot-verified here, and how to ship it safely with a 2D fallback + deterministic settle.
---

## The headless screenshot sandbox has no WebGL context
`screenshot` / the headless browser in this environment cannot create a WebGL
context — three.js throws `Could not create a WebGL context ... BindToCurrentSequence failed`.
This is an environment limitation, NOT a code bug. You CANNOT visually verify any
react-three-fiber / three.js rendering via the screenshot tool here. Real user
browsers have WebGL, so the 3D path works for them.

**How to apply:**
- Don't burn time trying to screenshot a `<Canvas>`; it will only ever show the
  Vite error overlay or a blank tray.
- Verify 3D work via: `typecheck`, deterministic construction reasoning, and a
  2D fallback you CAN screenshot.

## Feature-detect WebGL before mounting `<Canvas>`, don't rely only on an error boundary
R3F throws the context-creation error asynchronously (in its layout-effect / raf
init), so a React error boundary does NOT catch it — the broken Canvas still
mounts and Vite's dev overlay pops. Instead, feature-detect WebGL first
(`canvas.getContext('webgl')`) and render a 2D fallback when it's unavailable.
Keep an error boundary too as belt-and-suspenders for runtime context loss.
The fallback must still call `onComplete` so consumers' completion flow works.

## Deterministic dice: slerp to a precomputed face-up quaternion, no physics
For "the top face must equal a server/given value" dice, do NOT use a physics
engine (non-deterministic). Script the R3F animation: tumble from a random start
orientation, then ease/slerp to a `faceUpQuaternion` that orients the target
face to +Y. Top-face correctness is then guaranteed by construction. d100 is
shown as two d10s (tens + units): value 1 -> 00+1, 10 -> 10+0, 100 -> 00+0.
**Why:** approved approach for Realms VTT dice tray (artifacts/vtt/src/components/dice).

**Invariant when changing the throw animation (liveliness, scatter, bounce):**
the delta-rotation must decay to identity at the end of the tween (the
`(1 - e)` style factors must reach exactly 0 at p=1) so the final quaternion is
exactly `targetQuat`. Randomized spin/tumble/throw-origin may only shape the
*path*, never the landed face. Also keep the per-die settle callback firing once
at p>=1 — the tray counts settles to fire `onComplete`, and the session-room roll
queue depends on it. Skins are a pure visual layer (color + metalness/roughness/
opacity), device-local via localStorage; they never touch roll values.
