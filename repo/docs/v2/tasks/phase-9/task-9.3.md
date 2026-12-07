## 9.3 Connection core: auth sessions, connections, Meta client

**Goal:** platform-neutral backend for connecting: OAuth state sessions, saving a connection with its encrypted token, ownership and uniqueness rules, disconnect, the creator's connection list, and a Meta fetch helper that classifies errors. No Meta login yet.

**Depends on:** 9.2

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 8, 10 ("State and CSRF", "Token storage", "Secrets", "Ownership and uniqueness"), 11 and 13 (Disconnect row); convex/lib/roles.ts; convex/lib/r2.ts (model for reading required env vars); convex/samples.ts (`remove`, model for owner checks and scheduled cleanup); convex/samples.test.ts (model for tests); convex/crons.ts; convex/lib/socialCrypto.ts

**Build:**
- `convex/lib/meta.ts` (no Convex imports):
  - `metaEnv(name)`: reads `process.env` and throws "Social connections are not configured" when the var is missing.
  - `metaReady(platform)`: true when every var for that platform is set (section 10, "Secrets").
  - `graphUrl(host, path)`: puts `META_GRAPH_VERSION` into the URL for both hosts.
  - `metaFetch(url, init)`: returns `{ ok: true, data, usage }` or `{ ok: false, error: { class, code?, subcode?, retryAfterMinutes? } }`. It never throws on a Meta error, never logs the URL or the body, and logs only `class`, `code` and `subcode`.
  - `classifyMetaError(status, body)` and `parseUsage(headers)`, both pure, following the section 8 table.
- `convex/socialConnections.ts`:
  - `availability`: a query with a `Public:` doc comment. Returns `{ instagram, facebook }` from `metaReady`. Booleans only.
  - `listMine`: a query, `null` for a signed-out or non-creator caller. For each of the caller's connections it returns `_id`, `platform`, `handle`, `profileUrl`, `pictureUrl`, `accountType`, `status`, `reauthReason`, `showOnProfile`, `connectedAt`, `lastSyncedAt`, `syncStatus`, `failureCount`. Never tokens, `externalId` or `metaUserId`.
  - internal `createAuthSession({ platform, stateHash })`:
    - `requireRole(ctx, ["creator"])`, and the caller has a `creatorProfiles` row (else `ConvexError("not_available")`).
    - Deletes the caller's unused sessions for that platform.
    - Inserts with `expiresAt` = now + `SOCIAL_AUTH_SESSION_TTL_MINUTES`, status `started`.
  - internal `consumeAuthSession({ platform, stateHash })`: `requireRole` creator. Rejects with `ConvexError("expired")` a missing, expired, used, other-platform or other-user session. Sets `usedAt` and returns `{ sessionId }`.
  - internal `saveConnection({ creatorId, platform, externalId, metaUserId?, handle, profileUrl, pictureUrl?, accountType, token: { kind, cipher, iv, keyVersion, expiresAt?, scopes } })`:
    - `already_connected` if another creator has this `platform` + `externalId`.
    - `different_account` if this creator already has that platform with another `externalId`.
    - Otherwise upsert: `status` `active`, no `reauthReason`, `syncStatus` `pending`, `failureCount` 0, `nextSyncAt` now. `showOnProfile` true only on insert. The connection's single `socialTokens` row is replaced.
    - Returns `{ connectionId }`.
  - internal `getForSync({ connectionId })`: the connection and its token row, for actions only.
  - internal `markNeedsReauth({ connectionId, reason })`.
  - `setShowOnProfile({ connectionId, show })` mutation: owner only.
  - `disconnect({ connectionId })` mutation: owner only. Deletes the token row, every `socialMedia` row and the connection in one mutation. Instagram and the Page share one Meta login: both platforms use `metaUserId`, and `metaReady` needs the same vars for both.
  - internal `removeExpiredSessions`: deletes sessions past `expiresAt`, in batches of `SOCIAL_SYNC_BATCH_SIZE`, using `by_expiresAt`.
- `convex/crons.ts`: run `removeExpiredSessions` every `SOCIAL_AUTH_SESSION_TTL_MINUTES`.

**Files:** convex/lib/meta.ts, convex/meta.test.ts, convex/socialConnections.ts, convex/socialConnections.test.ts, convex/crons.ts, docs/v2/STATUS.md
**Data:** writes `socialAuthSessions`, `socialConnections`, `socialTokens`, deletes `socialMedia`
**Config:** uses `META_GRAPH_VERSION`, `SOCIAL_AUTH_SESSION_TTL_MINUTES`, `SOCIAL_SYNC_BATCH_SIZE`, `MAX_CONNECTIONS_PER_PLATFORM`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a public function seems to need a token field; a query must read `process.env` in a way convex-test cannot run

**Acceptance:**
- convex-test (`convex/meta.test.ts`):
  - `classifyMetaError` maps code 190 → `auth`, 10 → `permission`, 4, 17, 32, 613, 80001 and 80002 → `rate_limited`, HTTP 500 → `transient`, code 100 → `not_found`, and anything else → `other`.
  - `parseUsage` reads `estimated_time_to_regain_access` from a sample `X-Business-Use-Case-Usage` header.
- convex-test (`convex/socialConnections.test.ts`):
  - `createAuthSession` is rejected for a brand and for a creator with no profile.
  - `consumeAuthSession` works once; a second call, another creator, the other platform and an expired session get `expired`.
  - `saveConnection` gives `already_connected` for a second creator with the same account, and `different_account` for the same creator with a new account. Saving the same account again keeps one connection and one token row.
  - `listMine` returns `null` for a brand. Its rows have no `cipher`, `iv`, `externalId` or `metaUserId` keys.
  - `disconnect` by another creator is rejected. By the owner it leaves no connection, token or media rows.
  - `removeExpiredSessions` deletes only expired rows.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.3 Connection core — OAuth state sessions, saveConnection with ownership rules and encrypted token, listMine, disconnect, Meta fetch helper with error classes`
**Out of scope:** Meta logins (9.4, 9.5), syncing (9.6), Facebook revoke on disconnect (9.5), UI.
