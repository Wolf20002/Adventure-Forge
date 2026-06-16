#!/bin/bash
set -e
pnpm install --frozen-lockfile
pnpm --filter db push

# Rebuild shared library type declarations so artifacts don't resolve stale
# .d.ts through TypeScript project references after a merge regenerates a
# library's source (e.g. the API client codegen). Without this, consuming
# artifacts typecheck against outdated declarations and the build breaks
# (which surfaces to users as a blank/white page).
pnpm run typecheck:libs

# Drop stale Vite pre-bundle caches so dev servers re-optimize regenerated
# workspace dependencies (e.g. the API client) instead of serving an outdated
# bundle that is missing newly added exports.
rm -rf artifacts/*/node_modules/.vite
