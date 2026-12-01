## 10.14 Suggested creators to invite

**Goal:** on each open campaign the brand sees its best-matched creators, ranked by fit, rank and engagement, each with the reasons it was picked and a one-tap "Invite". The page nudges the brand to invite them first.

**Depends on:** 10.5 and 10.12. Phase 9 (9.8) is optional: without it, engagement falls back to self-reported numbers.

**Reads:** task-10.0.md (phase decisions); tech-stack.md sections 4 (`CAMPAIGN_SUGGESTION_*`) and 5 (`creatorProfiles`, `campaigns`, `brandProfiles`); social-integration.md section 12 ("Engagement rate"; only if Phase 9 is built); convex/creators.ts (`listPublic`, model for the scan); convex/campaignOrders.ts (`offer`); convex/lib/ranks.ts; convex/lib/socialMetrics.ts (only if it exists); components/brand/CampaignApplicants.tsx; app/brand/campaigns/page.tsx

**Build:**
- `convex/lib/config.ts`: `CAMPAIGN_SUGGESTION_COUNT`, `CAMPAIGN_SUGGESTION_SCAN_LIMIT`.
- `convex/campaignSuggestions.ts`, query `listForCampaign({ campaignId })`:
  - Owner brand only, `open` campaign only; `null` otherwise.
  - **Candidates:** approved creators (`by_approved`, at most `CAMPAIGN_SUGGESTION_SCAN_LIMIT`) with no application or order on this campaign.
  - **Platform:** a candidate needs a platform the campaign allows. That means an `active` connection on it once Phase 9 exists, or a self-reported social account on it before then.
  - **Sort order:**
    1. Category match: one of the creator's `categories` equals the brand profile's `category`.
    2. `completedOrders` (rank), highest first.
    3. Engagement, highest first. This is the verified engagement rate from `socialMetrics` when available; otherwise self-reported `avgViews ÷ followerCount` across their accounts, labeled "Self-reported".
    4. Preferred pay model fits `defaultPayModel` (`either` counts as a fit).
  - Returns the top `CAMPAIGN_SUGGESTION_COUNT`. Each row has `profileId`, display name, `completedOrders`, `preferredPayModel`, an engagement value with its `verified` flag (or none), and `reasons[]`.
  - `reasons` are short strings built only from those fields:
    - "Makes <category> content";
    - "Rank N" or "New";
    - "4.1% engagement (verified)";
    - "Prefers <model>".
    - Never a number the data doesn't hold.
- `components/brand/SuggestedCreators.tsx`, under each open campaign, **above** the applicants:
  - Heading "Top matches for this campaign" and the line "Inviting your top matches is the quickest way to fill your <N> open slots."
  - The first card carries a "Best match" badge. Each card shows the reasons as chips and a primary "Invite" button. "Invite" opens 10.5's offer box, prefilled with the campaign defaults and this creator's `profileId`.
  - Hidden when no slots are left. An empty state says "No matches yet. Invite by profile link below."
- `app/brand/campaigns/page.tsx`: right after a campaign is created, scroll to and highlight its "Top matches" section.
- `CampaignApplicants.tsx`: the existing "Invite a creator" link box moves below, under "Invite someone else".

**Files:** convex/lib/config.ts, convex/campaignSuggestions.ts, convex/campaignSuggestions.test.ts, components/brand/SuggestedCreators.tsx, components/brand/CampaignApplicants.tsx, app/brand/campaigns/page.tsx, docs/v2/STATUS.md
**Data:** reads `campaigns`, `brandProfiles`, `creatorProfiles`, `applications`, `orders` (`by_campaign`), and `socialConnections` / `socialMedia` when they exist. Writes nothing.
**Config:** adds `CAMPAIGN_SUGGESTION_COUNT`, `CAMPAIGN_SUGGESTION_SCAN_LIMIT`
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand with an open campaign, and at least three approved creators exist, for the browser check
**Stop and ask if:** verified engagement needs more than `SOCIAL_MEDIA_FETCH_LIMIT` media rows per creator; the brand has no profile category (the category step is then skipped; ask whether campaigns need their own category)

**Acceptance:**
- convex-test (`convex/campaignSuggestions.test.ts`):
  - A matching-category creator with 3 completed orders comes before a non-matching one with 30.
  - Among matching creators, 20 completed orders comes before 5.
  - At equal rank, higher engagement comes first.
  - A creator who already applied or has an order on the campaign is left out, and so is one without an allowed platform.
  - Another brand gets `null`. Every `reasons` string matches the row's own data.
- In the browser:
  - A new campaign scrolls to "Top matches" with a "Best match" badge.
  - "Invite" opens the offer prefilled, and the invited creator then leaves the list.
  - With no slots left the section is gone.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.14 Suggested creators to invite — listForCampaign by category, rank and engagement with reasons; Top matches with Best match badge and one-tap Invite above applicants`
**Out of scope:** emailing or notifying suggested creators, paid promotion of creators, machine-learned matching, made-up claims ("3× more likely") in the nudge text.
