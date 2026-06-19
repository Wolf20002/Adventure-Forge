---
name: VTT vite build/dev env vars
description: Running vtt's vite build/dev outside its workflow needs PORT and BASE_PATH set.
---

`artifacts/vtt/vite.config.ts` throws at config-load time if `PORT` or `BASE_PATH`
are missing (not just at serve time). The workflow injects both, but a manual
`npx vite build`/`vite` from the shell fails with
"PORT environment variable is required" then "BASE_PATH environment variable is required".

**How to apply:** to verify a vtt build from the shell, run
`PORT=3000 BASE_PATH=/vtt npx vite build --config vite.config.ts`. Typecheck
(`tsc -p tsconfig.json --noEmit`) needs no env vars.
