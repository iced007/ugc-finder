## 10.11 Campaign earnings box on the order pages

**Goal:** the brand and the creator see a campaign order's progress live: earned so far against the maximum, days live against pay days, views against the target, the last check, and what to do when checks are paused.

**Depends on:** 10.9

**Reads:** task-10.0.md (phase decisions); tech-stack.md section 7 ("Campaign orders"); social-integration.md section 20 ("Telling deleted from broken"); convex/campaignPosts.ts; convex/lib/orderRules.ts (`campaignEarned`); convex/lib/ledger.ts (`ledgerTotals`); components/brand/BrandOrderView.tsx; components/creator/CreatorOrderView.tsx; components/orders/PostPanel.tsx (model for cards and formatting; do not edit)

**Build:**
- `convex/campaignPosts.ts`, query `getProgress({ orderId })`:
  - The order's brand or creator only, `null` otherwise. `null` for direct-hire orders.
  - Returns the model and terms, `hold`, `earned`, `released`, `fee` and `refunded` (from the ledger), `daysLive` and `payDays`, `views`, `viewTarget`, `lastSeenAt` and `state`.
  - `state` is one of: `waiting_for_post`, `live`, `checking_again` (`missingChecks` > 0), `paused` (connection not `active`), `completed`, `removed`, `aftercare`.
  - The connection's platform and handle, never its ID or token.
- `components/orders/CampaignProgress.tsx`:
  - A progress bar of earned / hold.
  - "Day N of M", and "N views of T" (or "N views" with no target).
  - For `fixed_bonus` with a target: "Bonus ৳B when the video reaches T views", or "Bonus earned".
  - "Last checked <relative time>".
  - `paused`: the creator sees "Reconnect your account to keep earning" with a link to `/creator/social`; the brand sees "Checks are paused while the creator reconnects".
  - `removed` and `completed`: a summary with the refund.
  - The creator also sees `CAMPAIGN_CREATOR_TERMS` once completed.
- Both order views render it for campaign orders, above the post panel.

**Files:** convex/campaignPosts.ts, convex/campaignPosts.test.ts, components/orders/CampaignProgress.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, docs/v2/STATUS.md
**Data:** reads `orders`, `posts`, `ledgerEntries`, `socialConnections`; writes nothing
**Config:** none new
**Allowed new dependencies:** none
**Manual steps:** the 10.8 tester order; the user signs in as the brand and the creator in two windows
**Stop and ask if:** the box needs data the post or ledger does not hold

**Acceptance:**
- convex-test:
  - `getProgress` returns `null` to another brand and to a direct-hire order.
  - The fixed + bonus example after day 9 shows `earned` 7,500 and `released` 6,000.
  - `state` is `paused` for a `needs_reauth` connection.
  - No ID of a connection or token is returned.
- In the browser: both pages show the same numbers and update without a reload after a check.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.11 Campaign earnings box — getProgress query and CampaignProgress on both order pages with paused and removed states`
**Out of scope:** charts of views over time, notifications.
