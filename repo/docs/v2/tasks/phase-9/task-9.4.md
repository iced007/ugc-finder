## 9.4 Instagram connect and the creator's Social accounts page

**Goal:** a creator opens `/creator/social`, taps "Connect Instagram", approves on instagram.com, and comes back to see the account connected. Cancel, ineligible accounts, missing permissions and duplicate accounts each show a clear message. The creator can hide the account from the profile or disconnect it.

**Depends on:** 9.3; for the browser checks, the Meta app and env vars from 9.1

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 5 (Instagram), 6 (Instagram rows), 10 ("Why the callbacks are Next.js route handlers", flow), 14 (Creator) and 16 (rows for personal account, permissions, cancel, state, already connected, different account); convex/socialConnections.ts; convex/lib/meta.ts; convex/lib/socialCrypto.ts; app/creator/orders/page.tsx (model for a creator-only page); app/creator/profile/page.tsx (model for `convexAuthNextjsAccessToken` and `fetchQuery`); components/dashboard/DashboardShell.tsx; lib/config.ts (`APP_NAME`)

**Build:**
- `convex/instagramConnect.ts`:
  - `start` action:
    - Returns `{ ok: false, code: "not_available" }` unless `metaReady("instagram")`.
    - Makes a state with `newState()` and calls `createAuthSession` with its hash.
    - Returns `{ ok: true, url }`: the authorize URL with `client_id` = `INSTAGRAM_APP_ID`, `redirect_uri` = `<SITE_URL>/api/social/instagram/callback`, `response_type=code`, the two scopes from section 4, and `state`.
  - `complete({ code, state })` action:
    1. `consumeAuthSession`.
    2. Exchange the code (`POST https://api.instagram.com/oauth/access_token`); handle a flat or a `data`-wrapped response.
    3. Swap for the long-lived token.
    4. `GET /me` with the fields in section 5.
    5. `checkInstagramGrant`.
    6. `encryptToken`, then `saveConnection` with `kind` `ig_user`, `expiresAt` from `expires_in`, `accountType` `business` or `creator`, and `profileUrl` `https://www.instagram.com/<username>/`.

    Maps each `ConvexError` and `metaFetch` failure to a `SOCIAL_CONNECT_ERROR_CODES` value (`failed` when nothing else fits). Returns `{ ok }` or `{ ok: false, code }`.
  - `checkInstagramGrant({ accountType, permissions })`: an exported pure function. `ineligible` unless the type is `Business` or `Media_Creator`. `missing_permissions` unless both scopes are granted.
  - The `externalId` is the field 9.1 confirmed in V5.
- `app/api/social/instagram/callback/route.ts` (GET):
  - With `error=access_denied`, redirect to `/creator/social?error=denied`.
  - Without `code` or `state`, redirect with `error=expired`.
  - Otherwise call `fetchAction(api.instagramConnect.complete, { code, state }, { token })`. With no auth token, redirect to `/signin`. Redirect to `/creator/social?connected=instagram` or `?error=<code>`.
  - Never log the request URL or the params.
- `app/creator/social/page.tsx`: creator-only, with the same redirect as `app/creator/orders/page.tsx`. Renders `SocialConnections` inside `DashboardShell`.
- `components/creator/SocialConnections.tsx`:
  - Uses `availability` and `listMine`.
  - Instagram card, not connected: why connecting helps (Verified badge, brands see real numbers), "We never ask for your password", what is read and who sees it, and a "Connect Instagram" button that calls `start` and goes to the URL. If the platform is not available: "Coming soon".
  - Instagram card, connected: picture, @handle, "Verified" badge, connected date, "Show on my profile" switch (`setShowOnProfile`).
  - "Disconnect" with a confirm step that says data is deleted now. After disconnecting: "To remove access completely, also remove <APP_NAME> in Instagram's settings under apps and websites."
  - Needs-reauth state with the reason in plain words and "Reconnect Instagram", which runs the same `start`.
  - One message per `?error=` code and a success banner for `?connected=instagram`, dismissible, with the URL cleaned after showing.
- `components/dashboard/DashboardShell.tsx`: add "Social" (`/creator/social`) to the creator nav after "Samples".

**Files:** convex/instagramConnect.ts, convex/instagramConnect.test.ts, app/api/social/instagram/callback/route.ts, app/creator/social/page.tsx, components/creator/SocialConnections.tsx, components/dashboard/DashboardShell.tsx, docs/v2/STATUS.md
**Data:** writes `socialAuthSessions`, `socialConnections`, `socialTokens` through 9.3 functions
**Config:** uses `META_GRAPH_VERSION`, `SOCIAL_CONNECT_ERROR_CODES`
**Allowed new dependencies:** none
**Manual steps:** the Instagram tester from 9.1 signs in on instagram.com during the browser check. The owner does this; the agent never types Meta credentials.
**Stop and ask if:** V3, V4 or V5 in section 17 are empty; `proxy.ts` redirects the callback route; the callback cannot read the Convex auth token in a route handler

**Acceptance:**
- convex-test (`convex/instagramConnect.test.ts`): `checkInstagramGrant` returns `ineligible` for a `Personal` type, `missing_permissions` when `instagram_business_manage_insights` is missing, and ok for `Media_Creator` and `Business` with both scopes.
- In the browser (tester account, done by the owner):
  - Connect shows Instagram's consent screen and no password field on our site, then returns to `/creator/social` with @handle and "Verified".
  - Cancelling shows "Connection cancelled. Nothing was shared".
  - Opening the callback URL again shows the expired message.
  - Disconnect removes the card.
  - A brand opening `/creator/social` is redirected.
- `grep -rn "access_token" app components` finds nothing.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.4 Instagram connect and Social accounts page — Business Login for Instagram with state check, long-lived token encrypted, /creator/social with connect, hide, reconnect and disconnect`
**Out of scope:** metrics and syncing (9.6, 9.9), Facebook (9.5), token refresh (9.6), the public profile (9.10).
