---
name: react-konva with React 19
description: react-konva major version must match the installed React major (19), or canvas crashes at runtime
---

react-konva must match the React major version. With React 19, install `react-konva@^19`
(not v18). react-konva@18 crashes at runtime with `Cannot read properties of undefined
(reading 'ReactCurrentOwner')` because that internal was removed in React 19. Typecheck
passes either way — the failure is runtime-only.

**Why:** react-konva embeds react-reconciler, which reaches into React's secret internals
(`ReactCurrentOwner`). The shape of those internals changed in React 19.

**How to apply:** When adding react-konva to a React 19 project, pin `^19`. After bumping,
clear the Vite dep cache (`rm -rf node_modules/.vite artifacts/<app>/node_modules/.vite`)
and restart — Vite caches the optimized dep by content hash and may serve the stale build.
