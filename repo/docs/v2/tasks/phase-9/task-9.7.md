## 9.7 Facebook Page sync

**Goal:** connected Facebook Pages sync daily: name, link, picture, followers and the four 28-day Page metrics. Recent posts with their insights are added only if 9.1 confirmed them (V14).

**Depends on:** 9.5, 9.6, and 9.1 rows V11 to V14 and V19

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 7 (Facebook Page fields, Page insights, posts), 8, 11 (`stats`, `socialMedia`) and 13; section 17 rows V11 to V14 and V19; convex/socialSync.ts; convex/instagramSync.ts (model; do not edit); convex/facebookConnect.ts; convex/lib/meta.ts

**Build:**
- `convex/facebookSync.ts`, internal action `syncConnection({ connectionId })`:
  1. `getForSync`; stop unless `active`. Decrypt the Page token.
  2. `GET /<pageId>` for `name`, `link`, `followers_count`, and the picture call from V12.
  3. `GET /<pageId>/insights?metric=page_media_view,page_total_media_view_unique,page_post_engagements,page_video_views&period=days_28`. Take the latest value of each metric into `stats.mediaViews28d`, `uniqueViewers28d`, `postEngagements28d` and `videoViews28d`.
     - An empty `data` array for a metric leaves it `undefined`.
     - If the Page has under 100 likes and Meta returns no insights, store `followers` only. This is a success, not an error.
  4. Only if V14 is Confirmed: `GET /<pageId>/published_posts` with `limit` = `SOCIAL_MEDIA_FETCH_LIMIT` and the fields V14 confirmed. Then post insights `post_media_view` and `post_reactions_by_type_total` for posts inside `SOCIAL_METRIC_WINDOW_DAYS`.
     - `kind` is `post`. `views` = `post_media_view`. `likes` = the sum of the reaction counts. `comments` and `shares` only if V14 confirmed them.
     - If V14 is Not available, `media` is an empty array.
  5. `applySyncResult` or `recordFailure`, exactly as Instagram does.
- `convex/facebookSync.ts` also exports the pure helpers `mapPageInsights(data)` and `mapPost(post, insights)`.
- `convex/socialSync.ts`: `dispatchDue` and `requestRefresh` schedule `internal.facebookSync.syncConnection` for Facebook rows.
- `convex/facebookConnect.ts`: call `scheduleFirstSync` after `saveConnection` in `choosePage`.

**Files:** convex/facebookSync.ts, convex/facebookSync.test.ts, convex/socialSync.ts, convex/socialSync.test.ts, convex/facebookConnect.ts, docs/v2/STATUS.md
**Data:** writes `socialConnections` (stats, sync fields), `socialMedia` (posts, only if V14)
**Config:** uses the same names as 9.6
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** V11 to V13 are empty; Page insights need a permission not in section 4; a Facebook Reels or video endpoint seems needed (out of scope)

**Acceptance:**
- convex-test (`convex/facebookSync.test.ts`):
  - `mapPageInsights` reads the latest `days_28` value of each metric.
  - It leaves a metric with no values `undefined`.
  - It ignores unknown metric names.
- convex-test (`convex/facebookSync.test.ts`, only if V14): `mapPost` sums the reaction types into `likes`.
- convex-test (`convex/socialSync.test.ts`): `dispatchDue` schedules the Facebook sync for a Facebook row and the Instagram sync for an Instagram row.
- In the dashboard: after connecting the tester Page, `stats.followers` matches the Page. For a Page with 100 or more likes, the 28-day fields are filled. For a Page with fewer, only `followers` is filled and `syncStatus` is `ok`.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.7 Facebook Page sync — Page profile, followers and four 28-day Page insights; recent posts if V14 confirmed; dispatch and first sync for Pages`
**Out of scope:** Facebook Reels and video insights, Page demographics, a Facebook engagement rate unless posts are built (then 9.8 covers it).
