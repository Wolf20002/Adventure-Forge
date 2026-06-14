---
name: Socket.io auth and path in the proxied artifact setup
description: How realtime must be authenticated and routed in this monorepo's /api proxy model
---

**Path routing:** the web artifact (vtt) is served at `/` and the api-server owns `/api/*`
behind the Replit preview proxy. A socket.io client connecting from the browser must use
`path: \`${import.meta.env.BASE_URL}api/socket.io\`` so the upgrade routes through `/api` to
api-server. Using just `/socket.io` hits the vite dev server and never connects. Server side
sets `path: "/api/socket.io"`.

**Auth:** HTTP routes are gated by Clerk cookie auth, but socket rooms are a separate channel.
Without handshake auth, any client could `session:join` an arbitrary sessionId and receive
`message:new` / `members:update` / `initiative:update` broadcasts — bypassing membership
checks. So the socket server must:
1. Authenticate the handshake via Clerk (`authenticateRequest` from `@clerk/express` on
   `socket.request`, resolving `publishableKey` the same way `clerkMiddleware` does), reject
   unauthenticated connections in `io.use`.
2. On `session:join`, verify the authenticated user is a member of that session before
   `socket.join`.

**Why:** an architect review flagged the unauthenticated room-join as a severe realtime
data-leak across sessions.

**How to apply:** whenever adding realtime broadcasts scoped to a resource, authenticate the
handshake and re-check authorization at room-join time — never trust the client's room id.
