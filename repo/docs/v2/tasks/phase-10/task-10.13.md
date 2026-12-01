## 10.13 Rank badges

**Goal:** brands see each creator's rank on directory cards, the public profile and the applicant cards. Creators see their rank and how many orders until the next one on their dashboard.

**Depends on:** 10.12 (and 10.5 for the applicant cards)

**Reads:** task-10.0.md (phase decisions); convex/lib/ranks.ts; convex/creators.ts (`publicFields`); app/creators/page.tsx; app/creators/[profileId]/page.tsx; components/brand/CampaignApplicants.tsx; app/creator/page.tsx; components/dashboard/StatCard.tsx (use as is)

**Build:**
- `components/creator/RankBadge.tsx`: shows `rankFor(completedOrders).label` and "N completed orders". "New" is styled as neutral, never as a warning.
- The badge on directory cards, the public profile header and each applicant card.
- Creator dashboard: a `StatCard` "Rank" with the label, and "N more completed orders to Rank X" when there is a next rank.

**Files:** components/creator/RankBadge.tsx, app/creators/page.tsx, app/creators/[profileId]/page.tsx, components/brand/CampaignApplicants.tsx, app/creator/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand and a creator for the browser check
**Stop and ask if:** the creator dashboard has no query returning `completedOrders` (add it to `creatorProfiles.getMine` only after asking)

**Acceptance:**
- In the browser: a creator with 12 completed orders shows "Rank 1" on the directory card, profile and applicant card. A creator with 0 shows "New". The creator dashboard shows "8 more completed orders to Rank 2".
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.13 Rank badges — RankBadge on directory, profile and applicant cards; rank card on the creator dashboard`
**Out of scope:** rank filters, leaderboards, rewards per rank.
