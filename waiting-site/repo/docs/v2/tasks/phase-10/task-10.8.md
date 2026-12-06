## 10.8 Daily campaign check and daily pay

**Goal:** each live campaign post is checked about once a day. Views are stored, the creator is paid for the days and views so far, a deleted video ends the order with a refund and a profile mark, and a broken connection pauses pay.

**Depends on:** 10.7

**Reads:** task-10.0.md (phase decisions); social-integration.md sections 8, 13 and 20; section 17 rows V22 and V23; tech-stack.md section 7 ("Campaign orders"); convex/campaignPosts.ts; convex/campaignMeta.ts; convex/socialSync.ts (model for `dispatchDue`, leases and backoff); convex/lib/meta.ts (error classes); convex/orderMachine.ts (`transition`, `payCampaign`); convex/crons.ts

**Build:**
- `convex/schema.ts`: `creatorProfiles.removalMarks?`.
- `convex/lib/config.ts`: the 10.8 names from tech-stack.md section 4.
- `convex/campaignChecks.ts` (internal functions):
  - `dispatchDue`: up to `CAMPAIGN_SYNC_BATCH_SIZE` `api` posts from `by_nextCheckAt` with `nextCheckAt` ≤ now whose order is `live_period`. For each, it sets a lease (`nextCheckAt` = now + `SOCIAL_SYNC_LEASE_MINUTES`) and schedules `checkPost`.
  - `recordSeen({ postId, views })`: `views` = max(old, new), `lastSeenAt` = now, `missingChecks` 0, `nextCheckAt` = now + `CAMPAIGN_SYNC_INTERVAL_HOURS`, then `payCampaign`.
  - `recordMissing({ postId })`: `missingChecks` + 1 and a recheck after `CAMPAIGN_MISSING_RECHECK_MINUTES`. At `CAMPAIGN_REMOVAL_CONFIRM_CHECKS`:
    - post `status: "removed_early"`, `removedAt` = now;
    - `transition` to `removed_early` (system), which refunds the rest;
    - the creator's `removalMarks` + 1.
  - `recordPaused({ postId })`: no pay, `nextCheckAt` = now + `CAMPAIGN_SYNC_INTERVAL_HOURS`. Once `lastSeenAt` is older than `CAMPAIGN_REAUTH_GRACE_DAYS`, the order ends by the section 7 rule:
    - `lastSeenAt` before `liveUntil`: as in `recordMissing`;
    - otherwise: leave it for 10.9's completion and do nothing here.
  - `recordRetry({ postId, retryAfterMinutes? })`: Phase 9 backoff.
  - Every handler does nothing if the order is no longer `live_period`.
- `convex/campaignMeta.ts`, internal action `checkPost({ postId })`:
  - The connection is not `active` → `recordPaused`.
  - Otherwise the 10.7 Meta calls. The V23 deleted-media error → `recordMissing`. `auth` / `permission` → `recordPaused` (and Phase 9's `recordFailure` for the connection). Rate limits and transient errors → `recordRetry`.
  - Never logs URLs or tokens.
- `convex/crons.ts`: `dispatchDue` every `CAMPAIGN_SYNC_CRON_MINUTES`.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/campaignChecks.ts, convex/campaignChecks.test.ts, convex/campaignMeta.ts, convex/crons.ts, docs/v2/STATUS.md
**Data:** `creatorProfiles.removalMarks?` (new); writes `posts` check fields, `creatorProfiles.removalMarks`, and `orders` / `ledgerEntries` / `orderEvents` through the machine
**Config:** adds `CAMPAIGN_SYNC_INTERVAL_HOURS`, `CAMPAIGN_SYNC_BATCH_SIZE`, `CAMPAIGN_SYNC_CRON_MINUTES`, `CAMPAIGN_REMOVAL_CONFIRM_CHECKS`, `CAMPAIGN_MISSING_RECHECK_MINUTES`, `CAMPAIGN_REAUTH_GRACE_DAYS`; uses `SOCIAL_SYNC_LEASE_MINUTES`, `SOCIAL_RETRY_BACKOFF_MINUTES`
**Allowed new dependencies:** none
**Manual steps:** the 10.7 tester order. For the removal check, the tester deletes a test Reel and the user runs `dispatchDue` twice from the Convex dashboard, `CAMPAIGN_MISSING_RECHECK_MINUTES` apart
**Stop and ask if:** V23 shows a deleted media item and an expired token give the same error; one check needs more than 3 Meta calls

**Acceptance:**
- convex-test (`convex/campaignChecks.test.ts`, internal mutations only):
  - `recordSeen` with lower views keeps the higher value.
  - On a `fixed_bonus` order, seen on day 3 and day 5, the ledger holds 5 days of pay.
  - One `recordMissing` changes nothing in the ledger. The second ends the order `removed_early`, refunds the rest and sets `removalMarks` to 1.
  - `recordPaused` pays nothing. Past the grace with `lastSeenAt` before `liveUntil`, the order is `removed_early`.
  - Handlers on a `completed` order do nothing.
  - `dispatchDue` picks only due posts on `live_period` orders and leases them.
- Tester check: the Reel's views appear on the next check, and deleting it ends the order after two checks.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.8 Daily campaign check — dispatchDue cron, checkPost action, recordSeen/Missing/Paused/Retry with daily payCampaign, removal refund and profile mark`
**Out of scope:** completion and aftercare (10.9), the order page box (10.11), creator disputes of a removal.
