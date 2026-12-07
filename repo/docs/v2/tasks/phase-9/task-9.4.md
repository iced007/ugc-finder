## 9.4 Meta connect backend (Page and Instagram)

**Goal:** the backend takes a creator from "Connect" through Meta's login to a saved Facebook Page connection and, if the Page has one, its Instagram connection. No UI.

**Depends on:** 9.3; 9.1 rows V2 to V5, V9, V11, V12 and V15

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 3 to 6, 10 (flow, "Ownership and uniqueness"), 11 (`socialAuthSessions`) and 16; section 17 rows V2 to V5, V9, V11, V12, V15; convex/socialConnections.ts; convex/socialConnections.test.ts; convex/lib/meta.ts; convex/lib/socialCrypto.ts; lib/convexAuth.tsx

**Build:**
- `convex/socialConnections.ts`:
  - internal `holdPages` (the caller's own used session: status `awaiting_page`, Page list, encrypted user token, new expiry).
  - `pendingPages({ sessionId: v.string() })` query: the caller's own unexpired `awaiting_page` session, `pages` only, else `null`.
  - internal `takePendingSession`: same checks, returns the cipher fields and `metaUserId`, deletes the row.
  - `disconnect`: when it removes the creator's last Meta connection, schedule `internal.facebookConnect.revoke({ metaUserId })`.
- `convex/facebookConnect.ts`:
  - `start({ rerequest?: boolean })` action: the dialog URL from section 5 with `config_id`; `not_available` unless `metaReady`.
  - `complete({ code, state })` action: section 5 steps 3 to 7. All five permissions `granted`, else `missing_permissions`. No Page with `ANALYZE`: `no_pages`. Then `holdPages`; return `{ ok: true, sessionId }`.
  - `choosePage({ sessionId, pageId })` action: section 5 steps 8 and 9. `saveConnection` for the Page (`fb_page`), then for the linked Instagram account (platform `instagram`, token as V9 decided, `profileUrl` from the username). Returns `{ ok: true, instagram: "connected" | "none" | <error code> }`.
  - internal `revoke({ metaUserId })` action (section 6, Revoking), best effort.
  - Pure exports `listEligiblePages(accounts)` and `hasAllPermissions(permissions)`.
- `app/api/social/facebook/callback/route.ts` (GET): `error=access_denied` goes to `/creator/social?error=denied`; missing `code` or `state` to `error=expired`; no auth token to `/signin`; success to `/creator/social?choosePage=<sessionId>`. Never log the URL or params.

**Files:** convex/facebookConnect.ts, convex/facebookConnect.test.ts, convex/socialConnections.ts, convex/socialConnections.test.ts, app/api/social/facebook/callback/route.ts, docs/v2/STATUS.md
**Data:** `socialAuthSessions`, `socialConnections`, `socialTokens`
**Config:** `SOCIAL_AUTH_SESSION_TTL_MINUTES`, `META_GRAPH_VERSION`, `SOCIAL_CONNECT_ERROR_CODES`
**Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a listed V row is empty; the task passes 300 changed lines
**Acceptance:**
- convex-test: `listEligiblePages` and `hasAllPermissions` cases; `pendingPages` is `null` for another creator, expired and malformed IDs; `takePendingSession` works once; only the last disconnect schedules `revoke`.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.4 Meta connect backend — Facebook Login for Business, Page choice, Page and linked Instagram saved, revoke on last disconnect`
**Out of scope:** UI (9.5), syncing (9.6, 9.7).
