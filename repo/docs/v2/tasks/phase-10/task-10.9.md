## 10.9 Campaign completion and aftercare

**Goal:** a campaign order completes on its own when the pay days are over or a pay-per-view max is reached, and the brand gets back what wasn't earned. For `CAMPAIGN_AFTERCARE_DAYS` afterwards the post is still checked weekly: a deleted video adds a profile mark and moves no money. Brands see the marks on the creator's profile.

**Depends on:** 10.8

**Reads:** task-10.0.md (phase decisions); tech-stack.md sections 7 ("Campaign orders") and 9 (Campaign orders paragraph); social-integration.md section 20; convex/campaignChecks.ts; convex/campaignMeta.ts; convex/orderMachine.ts; convex/lib/orderRules.ts (`campaignEarned`); convex/creators.ts (`publicFields`); app/creators/[profileId]/page.tsx

**Build:**
- `convex/lib/config.ts`: `CAMPAIGN_AFTERCARE_DAYS`, `CAMPAIGN_AFTERCARE_INTERVAL_DAYS`.
- `convex/campaignChecks.ts`:
  - `recordSeen`, after `payCampaign`: when `lastSeenAt` ≥ `liveUntil`, or the order is `pay_per_view` and earned = `maxPrice`, call `completeCampaign`.
  - `recordPaused`, past the grace with `lastSeenAt` ≥ `liveUntil`: `completeCampaign`.
  - `completeCampaign`:
    - `transition` to `completed` (system), which refunds the rest.
    - Post `status: "completed"`, `aftercareUntil` = now + `CAMPAIGN_AFTERCARE_DAYS`, `nextCheckAt` = now + `CAMPAIGN_AFTERCARE_INTERVAL_DAYS`, `missingChecks` 0.
  - `dispatchDue` also picks `api` posts with status `completed` and `aftercareUntil` > now.
  - Aftercare results:
    - seen: next check in `CAMPAIGN_AFTERCARE_INTERVAL_DAYS`;
    - missing: the `CAMPAIGN_REMOVAL_CONFIRM_CHECKS` rule, then `removedAt` = now, `removalMarks` + 1 and no more checks (the order stays `completed`, no ledger entry);
    - paused: next check in `CAMPAIGN_AFTERCARE_INTERVAL_DAYS`, never a mark.
  - Past `aftercareUntil`, `nextCheckAt` is cleared.
- `convex/creators.ts`: `publicFields` adds `removalMarks` (missing means 0).
- Public profile: when `removalMarks` > 0, a muted line "Removed N campaign video(s) early". Nothing when 0.

**Files:** convex/lib/config.ts, convex/campaignChecks.ts, convex/campaignChecks.test.ts, convex/campaignMeta.ts, convex/creators.ts, app/creators/[profileId]/page.tsx, docs/v2/STATUS.md
**Data:** writes `posts` (status, `aftercareUntil`, `removedAt`), `creatorProfiles.removalMarks`, and `orders` / `ledgerEntries` / `orderEvents` through the machine
**Config:** adds `CAMPAIGN_AFTERCARE_DAYS`, `CAMPAIGN_AFTERCARE_INTERVAL_DAYS`
**Allowed new dependencies:** none
**Manual steps:** none beyond the 10.8 tester order
**Stop and ask if:** a completed order seems to need a status other than `completed` for an aftercare removal

**Acceptance:**
- convex-test (`convex/campaignChecks.test.ts`):
  - **Pay per view example:** at `liveUntil` with 60,000 views the order is `completed` with refund 2,000.
  - Reaching 100,000 views on day 5 completes it at once with no refund.
  - A `fixed_bonus` order seen after `liveUntil` completes with every day paid.
  - Aftercare: two missing checks add one mark, write no ledger entry and stop further checks. A paused aftercare check adds nothing.
  - No checks run after `aftercareUntil`.
- In the browser: a creator profile with a mark shows the line; one without shows nothing.
- Usable at 360px; `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.9 Campaign completion and aftercare — completeCampaign with refund of the rest, weekly aftercare checks, removal marks on the public profile`
**Out of scope:** rank effects (none by decision), notifications, admin tools for marks.
