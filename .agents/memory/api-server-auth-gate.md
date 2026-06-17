---
name: api-server auth gate
description: Why unauthenticated curl probes to the api-server can't confirm whether a route is registered
---

The api-server (`artifacts/api-server`, mounted `app.use("/api", router)`) returns `401` for unauthenticated requests to ANY path under `/api` — including paths with no matching route.

**Why:** Auth runs as a gate before route matching, so an unknown route and a real-but-unauthenticated route both return 401 (not 404). `currentUserId(req)` itself throws when unauthenticated, but the 401 is produced ahead of that.

**How to apply:** Don't use an unauthenticated `curl` 404-vs-other check to verify a new route is registered — it will always be 401. Confirm route registration instead via a clean compile + clean server start (server crashes on bad route code) or an authenticated request.
