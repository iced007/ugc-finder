## 9.6 Sync engine and Instagram sync

**Goal:** every active connection is synced on a schedule, with leases, backoff and needs-reauth handling. Instagram syncs fill account stats and up to `SOCIAL_MEDIA_FETCH_LIMIT` media rows with insights, and refresh the Instagram token before it gets old. A new connection syncs at once, and the creator can ask for a refresh.

**Depends on:** 9.4, and 9.1 rows V5 to V9 and V19

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 6 (Instagram long-lived row), 7 (Instagram media and media insights), 8, 11 (`socialConnections`, `socialMedia`, rules) and 13; section 17 rows V5 to V9 and V19; convex/socialConnections.ts; convex/lib/meta.ts; convex/lib/socialCrypto.ts; convex/instagramConnect.ts; convex/crons.ts; convex/orderTimers.ts (model for idempotent scheduled handlers)

**Build:**
- `convex/socialSync.ts`:
  - internal `dispatchDue`:
    - Takes up to `SOCIAL_SYNC_BATCH_SIZE` connections from `by_status_and_nextSyncAt` with `status` `active` and `nextSyncAt` ≤ now.
    - Sets each one's `nextSyncAt` = now + `SOCIAL_SYNC_LEASE_MINUTES` and `lastSyncAttemptAt` = now.
    - Schedules `internal.instagramSync.syncConnection` for Instagram rows. Facebook is skipped until 9.7.
  - internal `applySyncResult({ connectionId, profile: { handle, profileUrl, pictureUrl? }, stats, media[], token? })`:
    - Does nothing if the connection is gone or not `active`.
    - Upserts media by `externalId`, deletes media rows not in `media`, sets `stats` and profile fields, and replaces the token row when `token` is given.
    - Sets `lastSyncedAt` = now, `syncStatus` `ok`, `failureCount` 0 and `nextSyncAt` = now + `SOCIAL_SYNC_INTERVAL_HOURS`.
  - internal `recordFailure({ connectionId, errorClass, retryAfterMinutes? })`:
    - `auth`, `permission`, `not_found`: `markNeedsReauth` with `token_invalid`, `missing_permission` or `account_unavailable`. The token refresh path passes `token_expired`.
    - `rate_limited`: `syncStatus` `rate_limited`.
    - Others: `syncStatus` `failed`.
    - For every class except the reauth ones: `failureCount` + 1, and `nextSyncAt` = now + the larger of `SOCIAL_RETRY_BACKOFF_MINUTES[min(failureCount - 1, last)]` and `retryAfterMinutes`.
  - `requestRefresh({ connectionId })` mutation:
    - Owner only, `active` only.
    - Rejects with "Try again in N minutes" inside `SOCIAL_MANUAL_REFRESH_COOLDOWN_MINUTES` of `lastManualRefreshAt`.
    - Otherwise sets `lastManualRefreshAt` and `nextSyncAt` = now, and schedules the platform's sync at once.
  - `scheduleFirstSync(ctx, connectionId, platform)`: a helper the connect actions call after `saveConnection`.
- `convex/instagramSync.ts`, internal action `syncConnection({ connectionId })`:
  1. `getForSync`; stop if the connection is not `active`. Decrypt the token.
  2. Token refresh: if `refreshedAt ?? issuedAt` is older than `IG_TOKEN_REFRESH_AFTER_DAYS`, call `refresh_access_token`. If that fails with `auth`, record `token_expired` and stop.
  3. `GET /me` for the profile fields. Set `profileUrl` from the username.
  4. `GET /me/media` with `limit` = `SOCIAL_MEDIA_FETCH_LIMIT`, first page only.
  5. Map each item's `kind` with `toMediaKind(mediaType, productType?)`, using the V6 result.
  6. For items newer than `SOCIAL_METRIC_WINDOW_DAYS`: `GET /<id>/insights` with the per-type metric list from V7. Map `saved` to `saves`. Missing values stay `undefined`, never 0.
  7. `thumbnailUrl` = `thumbnail_url` for video, `media_url` for image and carousel, or none.
  8. Call `applySyncResult`, or `recordFailure` on the first failed call, using its class and `retryAfterMinutes`.

  Captions, comment text and media files are never read or stored.
- `convex/instagramSync.ts` also exports the pure helpers `toMediaKind` and `mapInsights(data)`, which turns Meta's insights response into `{ views?, reach?, likes?, comments?, shares?, saves? }`.
- `convex/instagramConnect.ts`: call `scheduleFirstSync` after a successful `saveConnection`.
- `convex/crons.ts`: run `dispatchDue` every `SOCIAL_SYNC_CRON_MINUTES`.

**Files:** convex/socialSync.ts, convex/socialSync.test.ts, convex/instagramSync.ts, convex/instagramSync.test.ts, convex/instagramConnect.ts, convex/crons.ts, docs/v2/STATUS.md
**Data:** writes `socialConnections` (stats, sync fields), `socialMedia`, `socialTokens`
**Config:** uses `SOCIAL_SYNC_*`, `SOCIAL_RETRY_BACKOFF_MINUTES`, `SOCIAL_MANUAL_REFRESH_COOLDOWN_MINUTES`, `IG_TOKEN_REFRESH_AFTER_DAYS`, `SOCIAL_MEDIA_FETCH_LIMIT`, `SOCIAL_METRIC_WINDOW_DAYS`, `META_GRAPH_VERSION`
**Allowed new dependencies:** none
**Manual steps:** none (the browser check uses the tester connection from 9.4)
**Stop and ask if:** V5 to V9 are empty; one sync needs more than `SOCIAL_MEDIA_FETCH_LIMIT` + 3 Meta calls; a metric marked deprecated in section 7 seems needed

**Acceptance:**
- convex-test (`convex/socialSync.test.ts`, calling the internal functions):
  - `dispatchDue` picks only due `active` rows, at most `SOCIAL_SYNC_BATCH_SIZE`, and pushes their `nextSyncAt` by the lease.
  - `applySyncResult` stores stats, upserts by `externalId`, and deletes media that dropped out. It resets `failureCount` and sets `nextSyncAt` 24 hours ahead.
  - `recordFailure`:
    - `transient` three times sets `nextSyncAt` 60, 240 and 720 minutes ahead.
    - `rate_limited` with `retryAfterMinutes: 300` waits 300 minutes.
    - `auth` sets `needs_reauth` and stops `dispatchDue` from picking the row.
  - `requestRefresh` is rejected for another creator and inside the cooldown.
  - `applySyncResult` on a disconnected connection writes nothing.
- convex-test (`convex/instagramSync.test.ts`):
  - `mapInsights` turns a sample response into numbers and leaves out a metric that has an empty `values` array.
  - `toMediaKind` follows V6.
- In the dashboard: after connecting the tester, the `socialMedia` table fills within a minute; `stats.followers` matches the Instagram app.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.6 Sync engine and Instagram sync — cron dispatch with lease and backoff, needs-reauth on auth errors, Instagram stats, media and insights, token refresh, first sync on connect, manual refresh`
**Out of scope:** Facebook sync (9.7), computed metrics (9.8), UI (9.9), more than one page of media, account-level insights.
