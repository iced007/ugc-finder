## 9.8 Metric calculations and the creator's analytics query

**Goal:** a pure, tested module computes the Phase 9 metrics exactly as defined, and a creator-only query returns each connection with its stats, computed metrics, reasons for missing metrics, freshness and recent media.

**Depends on:** 9.6 (9.7 for Facebook data, but the module does not need it)

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 7 ("Unavailable is not zero"), 12, 13 (Freshness) and 14 (Creator); convex/socialConnections.ts (`listMine`, model for the null rule and field lists); convex/lib/config.ts (Phase 9 names); convex/samples.test.ts (model for tests)

**Build:**
- `convex/lib/socialMetrics.ts` (pure, no Convex imports, all numbers from config, `now` passed in):
  - `pickSample(media, now)`: published within `SOCIAL_METRIC_WINDOW_DAYS`, older than `SOCIAL_MIN_MEDIA_AGE_HOURS`, newest first, at most `SOCIAL_METRIC_SAMPLE_SIZE`.
  - `averageViews(sample, kind)` returns `{ value?, median?, count, reason? }`. It uses items of that kind with `views` present. Under `SOCIAL_MIN_SAMPLE_ITEMS` items: no value, `reason` `not_enough_items`.
  - `engagementRate(sample, followers?)` returns `{ value?, count, reason? }`, per section 12: items with all of likes, comments, shares and saves; the value rounded to one decimal.
    - `reason` `no_followers` when `followers` is missing or 0.
    - `reason` `not_enough_items` under the minimum.
    - `reason` `hidden_likes` when items were dropped only for missing likes.
  - `averageReach(sample)`: same shape and minimum.
  - `freshness(lastSyncedAt?, now)`: `fresh`, `stale` (over `SOCIAL_STALE_AFTER_HOURS`), `hidden` (over `SOCIAL_HIDE_AFTER_DAYS`) or `never`.
  - Facebook: only if 9.7 built posts, `engagementRate` takes `{ likes, comments, shares }` and needs all three present. Otherwise Facebook computed metrics come back with `reason` `not_supported`.
- `convex/socialAnalytics.ts`, query `getMine`:
  - `null` for a signed-out or non-creator caller.
  - For each of the caller's connections: the `listMine` fields, `stats`, `freshness`, `computed` (`avgReelViews` or `avgVideoViews` per the V6 result, `engagementRate`, `avgReach`, each with `value`, `median` where given, `count` and `reason`), and the newest `SOCIAL_PUBLIC_MEDIA_COUNT` media.
  - Media fields: `kind`, `permalink`, `thumbnailUrl`, `publishedAt`, `views`, `reach`, `likes`, `comments`, `shares`, `saves`.
  - Uses `by_connection_and_publishedAt`. No tokens, `externalId` or `metaUserId`.

**Files:** convex/lib/socialMetrics.ts, convex/socialMetrics.test.ts, convex/socialAnalytics.ts, convex/socialAnalytics.test.ts, docs/v2/STATUS.md
**Data:** reads `socialConnections`, `socialMedia`
**Config:** uses `SOCIAL_METRIC_WINDOW_DAYS`, `SOCIAL_METRIC_SAMPLE_SIZE`, `SOCIAL_MIN_MEDIA_AGE_HOURS`, `SOCIAL_MIN_SAMPLE_ITEMS`, `SOCIAL_STALE_AFTER_HOURS`, `SOCIAL_HIDE_AFTER_DAYS`, `SOCIAL_PUBLIC_MEDIA_COUNT`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a formula in section 12 is ambiguous for a case the tests need; the owner has not answered D8 (then build both mean and median, as written)

**Acceptance:**
- convex-test (`convex/socialMetrics.test.ts`), with `now` fixed:
  - `pickSample` drops a 47-hour-old item, drops a 91-day-old item, and keeps 12 of 15 eligible items, newest first.
  - Reel views 100, 200, 600 give average 300 and median 200.
  - Two Reels give `not_enough_items`. A Reel with no `views` is not counted, and a Reel with `views` 0 is counted as 0.
  - Engagement with followers 1000 and items `(10, 2, 1, 2)`, `(20, 5, 0, 0)`, `(5, 0, 0, 0)` gives 1.5.
  - An item missing `saves` is skipped. Followers 0 gives `no_followers`.
  - `freshness` gives `fresh` at 71 hours, `stale` at 73 hours, `hidden` at 31 days and `never` without a sync.
- convex-test (`convex/socialAnalytics.test.ts`): `getMine` returns `null` for a brand. It returns a connection with `computed` and at most 6 media, and no `cipher`, `externalId` or `metaUserId` keys anywhere in the result.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.8 Metric calculations and creator analytics query — pure socialMetrics (sample, average and median views, engagement rate, reach, freshness) with tests, socialAnalytics.getMine`
**Out of scope:** UI (9.9), the brand query (9.10), storing computed values, follower history.
