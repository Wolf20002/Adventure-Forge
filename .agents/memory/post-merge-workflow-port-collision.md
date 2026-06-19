---
name: post-merge workflow port collision
description: Why api-server/vtt workflows show FAILED with EADDRINUSE right after a task merge, and how to recover.
---

Right after a task merge (and the post-merge setup/restart cycle), the long-running
artifact workflows can come up FAILED with a port-in-use error rather than a code error:
- `artifacts/api-server: API Server` -> `Error: listen EADDRINUSE ... 0.0.0.0:8080`
- `artifacts/vtt: web` -> `Error: Port <vtt port> is already in use`

**Why:** A stale process from the previous run/merge still holds the port when the new
workflow tries to bind. It is a transient port collision, not a regression in the merged code.

**How to apply:** Do not start debugging the code. Call `restart_workflow` on each FAILED
workflow (restart sends SIGTERM then SIGKILL, freeing the port) and they recover. The
mockup-sandbox workflow is usually unaffected. Confirm green via `refresh_all_logs` before
treating any remaining failure as a real bug.
