## 9.9 Creator analytics view

**Goal:** on `/creator/social`, each connected account shows its synced metrics, when they were last updated, which numbers are Verified and which are calculated, why any metric is missing, the sync state, and a "Refresh now" button.

**Depends on:** 9.8

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 12 (labels and limits), 13 (Freshness, "Refresh now") and 14 (Creator); convex/socialAnalytics.ts (`getMine` return shape); convex/socialSync.ts (`requestRefresh`); components/creator/SocialConnections.tsx; app/globals.css (color tokens only); lib/config.ts (`APP_NAME`)

**Build:**
- `lib/socialFormat.ts` (frontend only):
  - `formatCount` (1,234 / 12.3K / 1.2M).
  - `formatPercent` (one decimal).
  - `freshnessLabel(lastSyncedAt, freshness, now)`: "Updated 3 hours ago", "Last updated 12 Nov" or "Not synced yet".
  - `reasonText(reason)`: one plain sentence for each reason code (`not_enough_items`, `no_followers`, `hidden_likes`, `not_supported`, Page under 100 likes, `token_invalid`, `token_expired`, `missing_permission`, `account_unavailable`).
- `components/social/MetricTile.tsx`:
  - Props: label, value (number or undefined), format (`count` or `percent`), source (`meta` or `calculated`), optional sample note ("from your last 9 Reels") and optional reason.
  - An undefined value shows "—" with the reason under it. 0 shows "0".
  - A calculated source shows a small "Calculated by <APP_NAME>" note. Tokens from `app/globals.css` only.
- `components/creator/SocialAnalytics.tsx` (one connected account):
  - Instagram tiles: Followers, Following, Posts, Average Reel (or video) views with the median under it, Engagement rate ("by followers"), Average reach ("estimated").
  - Facebook tiles: Followers and the four 28-day metrics.
  - Recent content list: kind, date, views, likes, comments and "View on Instagram/Facebook" (opens the permalink in a new tab). The thumbnail uses a fixed 4:5 box, `loading="lazy"` and a placeholder on error.
  - Freshness line, sync state ("Syncing…", "Couldn't update — we'll retry", "Rate limited by Meta — we'll retry later", "Sync keeps failing" once `failureCount` ≥ `SOCIAL_MAX_FAILURES`).
  - "Refresh now" button calling `requestRefresh`, showing the cooldown message on rejection.
  - A short "About these numbers" note: Meta data can be up to 48 hours behind, reach is estimated, only the last 90 days count, and hidden like counts leave posts out.
- `components/creator/SocialConnections.tsx`: use `getMine` instead of `listMine` for connected cards, and render `SocialAnalytics` under each.

**Files:** lib/socialFormat.ts, components/social/MetricTile.tsx, components/creator/SocialAnalytics.tsx, components/creator/SocialConnections.tsx, docs/v2/STATUS.md
**Data:** none (reads through `getMine`)
**Config:** uses `SOCIAL_MAX_FAILURES` (imported from `convex/lib/config.ts`)
**Allowed new dependencies:** none
**Manual steps:** none (uses the tester connections from 9.4 to 9.7)
**Stop and ask if:** a chart library seems needed; a metric needs a value the query does not return

**Acceptance:**
- In the browser, creator with the tester accounts:
  - Instagram tiles show numbers that match the Instagram app's follower count.
  - A metric with too few posts shows "—" and the reason; a real 0 shows "0".
  - The freshness line updates after "Refresh now", and a second tap shows the cooldown message.
  - A broken thumbnail shows the placeholder.
- With a connection set to `needs_reauth` in the dashboard (dev data only), the card shows the reason and "Reconnect".
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.9 Creator analytics view — metric tiles with Verified/calculated labels and missing reasons, freshness and sync state, recent content list, Refresh now`
**Out of scope:** charts, follower growth, the public profile (9.10), editing self-reported numbers (9.11).
