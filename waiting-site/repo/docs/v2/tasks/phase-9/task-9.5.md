## 9.5 Facebook Page connect with Page picker

**Goal:** a creator taps "Connect Facebook Page", approves on facebook.com, picks one of their Pages, and sees it connected. Only that Page's token is kept; the user token is dropped. Disconnecting a Page also revokes the app at Meta.

**Depends on:** 9.4

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 3 (Facebook), 4 (permissions), 5 (Facebook Page), 6 (Facebook rows, Revoking), 11 (`socialAuthSessions`) and 16 (rows for no Pages, several Pages, under 100 likes, permissions, cancel); section 17 rows V10 to V12 and V15; convex/instagramConnect.ts and app/api/social/instagram/callback/route.ts (models; do not edit); convex/socialConnections.ts; convex/socialConnections.test.ts; components/creator/SocialConnections.tsx

**Build:**
- `convex/socialConnections.ts`:
  - internal `holdPages({ sessionId, metaUserId, pages, userTokenCipher, userTokenIv, keyVersion })`: the caller's own used Facebook session. Sets `status` `awaiting_page`, the Page list and the encrypted user token, and `expiresAt` = now + `SOCIAL_AUTH_SESSION_TTL_MINUTES`.
  - `pendingPages({ sessionId: v.string() })` query: `null` unless it is the caller's own `awaiting_page` session and not expired. Returns `pages` only.
  - internal `takePendingSession({ sessionId })`: the same checks. Returns the cipher fields and `metaUserId`, and deletes the session row.
  - `disconnect`: for a Facebook connection, also schedule `internal.facebookConnect.revoke({ metaUserId })` with `runAfter(0, …)`.
- `convex/facebookConnect.ts`:
  - `start` action: like Instagram. Dialog `https://www.facebook.com/<META_GRAPH_VERSION>/dialog/oauth` with `client_id` = `META_APP_ID`, `redirect_uri` = `<SITE_URL>/api/social/facebook/callback`, `response_type=code`, `config_id` = `META_LOGIN_CONFIG_ID` and `state`. Takes `{ rerequest?: boolean }` and adds `auth_type=rerequest` when true.
  - `complete({ code, state })` action:
    1. `consumeAuthSession`.
    2. Exchange the code, then swap with `fb_exchange_token`.
    3. `GET /me?fields=id`.
    4. `GET /me/permissions`: all three permissions must be `granted`, else `missing_permissions`.
    5. `GET /me/accounts?fields=id,name,tasks`.
    6. `listEligiblePages`. If no Page can analyze, return `no_pages`.
    7. Encrypt the user token and call `holdPages`. Return `{ ok: true, sessionId }`.
  - `choosePage({ sessionId, pageId })` action:
    1. `takePendingSession`.
    2. Decrypt the user token, `GET /me/accounts?fields=id,name,tasks,access_token`, and find `pageId`. It must have `ANALYZE`, else `no_pages`.
    3. `GET /<pageId>` for `name`, `link` and `followers_count`, and the picture with the call confirmed in V12.
    4. Encrypt only the Page token. `saveConnection` with `kind` `fb_page`, `accountType` `page`, `externalId` = `pageId`, `metaUserId`, `handle` = Page name, `profileUrl` = `link`.
    5. The user token is dropped: never stored outside the deleted session row.
  - `listEligiblePages(accounts)`: an exported pure function. Returns `{ pageId, name, canAnalyze }` for each Page, where `canAnalyze` = `tasks` includes `ANALYZE`.
  - internal `revoke({ metaUserId })` action: `DELETE /<metaUserId>/permissions` with the app token `<META_APP_ID>|<META_APP_SECRET>`. Best effort: a failure is logged by class only.
- `app/api/social/facebook/callback/route.ts`: same rules as the Instagram route. On success, redirect to `/creator/social?choosePage=<sessionId>`.
- `components/creator/FacebookPagePicker.tsx`:
  - Given `sessionId`: a radio list from `pendingPages`. Pages that cannot analyze are disabled, with "You need the Insights task on this Page".
  - "Connect this Page" calls `choosePage`. "Cancel" returns to the list.
  - If the session is gone: "That took too long. Start again".
  - Always shows the picker, even with one Page, so the creator confirms which Page goes public.
- `components/creator/SocialConnections.tsx`: a Facebook Page card with the same states as Instagram. "Reconnect" passes `rerequest: true` when the reason is `missing_permission`. Shows `FacebookPagePicker` when `?choosePage=` is present. Adds the `no_pages` message.

**Files:** convex/socialConnections.ts, convex/socialConnections.test.ts, convex/facebookConnect.ts, convex/facebookConnect.test.ts, app/api/social/facebook/callback/route.ts, components/creator/FacebookPagePicker.tsx, components/creator/SocialConnections.tsx, docs/v2/STATUS.md
**Data:** writes `socialAuthSessions` (`pages`, user token cipher for at most `SOCIAL_AUTH_SESSION_TTL_MINUTES`), `socialConnections`, `socialTokens`
**Config:** uses `SOCIAL_AUTH_SESSION_TTL_MINUTES`, `META_GRAPH_VERSION`, `SOCIAL_CONNECT_ERROR_CODES`
**Allowed new dependencies:** none
**Manual steps:** the Facebook tester from 9.1 signs in during the browser check (the owner does it)
**Stop and ask if:** V10, V11 or V12 are empty or say Not available; the Page token from V11 expires (then the user token would have to be kept, which changes section 6)

**Acceptance:**
- convex-test:
  - `listEligiblePages` marks a Page without `ANALYZE` as `canAnalyze: false`.
  - `pendingPages` returns `null` for another creator, an expired session and a malformed ID.
  - `takePendingSession` works once and leaves no session row.
  - `disconnect` of a Facebook connection schedules `revoke`.
- In the browser (tester, done by the owner):
  - Connect → Meta consent → picker lists the tester's Pages → picking one shows the Page name with "Verified".
  - Denying a permission shows the missing-permissions message, and "Reconnect" asks again.
  - A Facebook user with no Pages sees the no-Pages message.
  - Disconnect removes the card, and the app disappears from the tester's Facebook "Business integrations" / apps list (V15).
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.5 Facebook Page connect with Page picker — Facebook Login for Business, ANALYZE-only Page choice, Page token encrypted and user token dropped, revoke on disconnect`
**Out of scope:** Page metrics (9.7), several Pages per creator (D3), personal profiles, Instagram through Facebook Login.
