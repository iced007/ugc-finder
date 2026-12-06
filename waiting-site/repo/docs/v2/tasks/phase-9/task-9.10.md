## 9.10 Social Analytics Preview on the public creator profile

**Goal:** the public creator page shows each connected account the creator chose to show, with a Verified badge, followers and freshness. Signed-in brands and admins also see performance metrics and recent content. Nobody sees more than the creator allowed, and nothing private leaks through the public query.

**Depends on:** 9.9

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 12, 13 (Freshness) and 14 (Brand-facing); section 18, the D5 and D6 answers; convex/creators.ts (`publicFields`, `getPublic`); convex/socialAnalytics.ts; convex/lib/socialMetrics.ts; convex/lib/roles.ts; app/creators/[profileId]/page.tsx; components/social/MetricTile.tsx; lib/socialFormat.ts

**Build:**
- `convex/creators.ts`, `getPublic`: add `verifiedAccounts`, listed field by field like `publicFields`.
  - Includes connections with `showOnProfile` true whose `freshness` is not `hidden` or `never`.
  - Fields: `platform`, `handle`, `profileUrl`, `pictureUrl`, `followers` (from `stats`), `lastSyncedAt`, `freshness`.
  - Never `externalId`, `metaUserId`, `creatorId`, connection IDs or other stats.
- `convex/socialAnalytics.ts`, query `getForProfile({ profileId: v.string() })`:
  - `null` unless the caller is a `brand` or `admin`, and for a malformed ID, an unknown profile or an unapproved creator.
  - For the same connections as `verifiedAccounts`: the stats, the `computed` metrics and the newest `SOCIAL_PUBLIC_MEDIA_COUNT` media (same fields as `getMine`).
  - Drops `thumbnailUrl` when D5 is "no images".
- `components/social/SocialAnalyticsPreview.tsx` (client), with props `profileId` and `verifiedAccounts`:
  - One block per account: picture (placeholder on error), handle linking to the profile, platform name, a "Verified" badge with "Connected through Instagram/Facebook", followers and the freshness line. A `stale` account shows the warning.
  - Uses `getForProfile`. For brands and admins it adds the metric tiles from section 14 and a recent content grid: 2 columns at 360px, 3 from `sm`. Each item shows its thumbnail (if allowed), kind, date, views, likes, comments and "View on Instagram/Facebook".
  - For everyone else: "Sign in as a brand to see verified performance", linking to `/signin`.
  - Loading skeleton, and an error line "Couldn't load verified data" (the public part still shows).
- `app/creators/[profileId]/page.tsx`: render `SocialAnalyticsPreview` at the top of the "Social accounts" section when `verifiedAccounts` is not empty. The existing self-reported list stays below it, unchanged; 9.11 relabels it.

**Files:** convex/creators.ts, convex/socialAnalytics.ts, convex/socialAnalytics.test.ts, components/social/SocialAnalyticsPreview.tsx, app/creators/[profileId]/page.tsx, docs/v2/STATUS.md
**Data:** reads `creatorProfiles`, `socialConnections`, `socialMedia`
**Config:** uses `SOCIAL_PUBLIC_MEDIA_COUNT`, `SOCIAL_STALE_AFTER_HOURS`, `SOCIAL_HIDE_AFTER_DAYS`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** section 18 shows a D5 or D6 answer this spec does not cover; the page's `instant = false` setup (known-issues.md K.17) conflicts with a client query

**Acceptance:**
- convex-test (`convex/socialAnalytics.test.ts`):
  - `getPublic` returns `verifiedAccounts` for a shown, fresh connection.
  - It leaves out a connection with `showOnProfile` false, one synced 31 days ago, and one never synced.
  - It has no `externalId`, `metaUserId`, `creatorId` or token keys.
  - `getForProfile` returns `null` for a signed-out caller, a creator, an unapproved profile and a malformed ID.
  - `getForProfile` returns computed metrics for a brand and for an admin.
- In the browser:
  - Signed out, the tester creator's approved profile shows the Verified block with followers and the brand sign-in line.
  - As a brand, it shows the tiles and up to 6 content items.
  - Turning "Show on my profile" off on `/creator/social` removes the block live.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.10 Social Analytics Preview — verifiedAccounts on getPublic, brand/admin-only getForProfile with metrics and recent content, Verified block on the creator page`
**Out of scope:** the directory (D10), self-reported labels (9.11), comparisons between creators, export.
