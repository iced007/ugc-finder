## 10.7 Pick the campaign post from the connected account

**Goal:** after the draft is approved, the creator of a campaign order picks the posted video from their connected Instagram (or, when allowed, Facebook) account. The API confirms it, and the order goes straight to `live_period`. A link or screenshot is never accepted for a campaign order.

**Depends on:** 10.6; Phase 9 tasks 9.4 and 9.6 (9.5 and 9.7 for Facebook); 9.1 rows V20 to V23 filled

**Reads:** task-10.0.md (phase decisions); social-integration.md sections 7 (Instagram media), 10, 11 and 20; section 17 rows V20 to V23; tech-stack.md section 7 ("Campaign orders"); convex/schema.ts; convex/posts.ts (`insertPost`, `submitPost`); convex/socialConnections.ts; convex/lib/meta.ts; convex/instagramSync.ts (model for a Meta action and `mapInsights`); convex/orderMachine.ts (`transition`, `payCampaign`); components/orders/PostPanel.tsx

**Build:**
- `convex/schema.ts`: `posts.connectionId?` (`v.id("socialConnections")`).
- `convex/campaignPosts.ts`:
  - `listPickable({ orderId })`: creator owner only, `draft_approved` campaign order.
    - The creator's `active` connections on the campaign's platforms.
    - For Instagram: `socialMedia` rows of kind `reel` or `video` published after the order's `draft_approved` event, newest first. Returns external ID, permalink, thumbnail, published date and views.
    - Returns `{ needsConnection: true }` when no connection fits.
  - Internal mutation `linkPost({ orderId, connectionId, mediaExternalId, permalink, publishedAt, views })`:
    - Rechecks owner, status and platform, and that no other order uses this media.
    - Inserts the `posts` row: `source: "api"`, `postedAt` = `publishedAt`, `liveUntil` = `postedAt` + `payDays`, `lastSeenAt` = now, `views`, `missingChecks` 0, `nextCheckAt` = now + `CAMPAIGN_SYNC_INTERVAL_HOURS`.
    - Then `transition` to `posted` (creator) and to `live_period` (system), then `payCampaign`.
- `convex/campaignMeta.ts`, action `submitCampaignPost({ orderId, connectionId, mediaExternalId })`:
  - Creator only. Decrypts the connection's token.
  - Instagram: `GET /{media-id}?fields=id,permalink,timestamp`, then insights `views` (V22). Facebook: the V20 call.
  - Calls `linkPost`. Errors map to "Couldn't find that video on your account".
  - Facebook needs a fetch of the Page's recent videos for the picker. If V20 is Not available, Facebook is skipped and the spec's Stop and ask applies.
- `convex/posts.ts`: `insertPost` rejects campaign orders: "Pick your video from your connected account instead."
- `components/orders/CampaignPostPicker.tsx`, shown by `PostPanel` for campaign orders instead of the link and screenshot form:
  - Video tiles. Confirm shows "Keep this video up at all times. Removing it may count against your profile."
  - A "Connect Instagram" link to `/creator/social` when `needsConnection`.

**Files:** convex/schema.ts, convex/campaignPosts.ts, convex/campaignPosts.test.ts, convex/campaignMeta.ts, convex/posts.ts, components/orders/CampaignPostPicker.tsx, components/orders/PostPanel.tsx, docs/v2/STATUS.md
**Data:** `posts.connectionId?` (new); writes `posts`, and `orders` / `ledgerEntries` / `orderEvents` through the machine
**Config:** `CAMPAIGN_SYNC_INTERVAL_HOURS`, `META_GRAPH_VERSION`
**Allowed new dependencies:** none
**Manual steps:** a Meta tester creator account with a connected Instagram professional account and one Reel posted after the draft approval
**Stop and ask if:** V22 or V23 is empty or Different; Facebook is in the campaign's platforms and V20 says Not available; the picker needs media older than `socialMedia` holds

**Acceptance:**
- convex-test (`convex/campaignPosts.test.ts`, internal mutations only):
  - `linkPost` on a `draft_approved` campaign order leaves it `live_period` with `liveUntil` = `postedAt` + `payDays`. Linking the same media to a second order is rejected.
  - A direct-hire order is rejected.
  - `insertPost` on a campaign order is rejected.
  - `listPickable` hides media published before the approval, and returns `needsConnection` with no connection.
- In the browser (tester account): the creator picks the Reel, and both order pages show the post as live without a reload.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.7 Pick the campaign post — listPickable from the connected account, submitCampaignPost API check, linkPost straight to live_period, manual proof blocked for campaign orders`
**Out of scope:** daily checks (10.8), completion (10.9), the progress box (10.11), TikTok and YouTube.
