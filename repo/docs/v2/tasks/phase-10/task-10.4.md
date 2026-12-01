## 10.4 Open campaigns and applications for creators

**Goal:** an approved creator browses open campaigns, applies with a short pitch after agreeing to the keep-it-up terms, sees their applications, and can withdraw one.

**Depends on:** 10.1

**Reads:** task-10.0.md (phase decisions); tech-stack.md sections 4 (10.4 rows) and 5 (`applications`, `campaigns`); convex/campaigns.ts; convex/schema.ts; convex/lib/config.ts; convex/samples.ts (approved samples of a creator; read only); app/creator/orders/page.tsx and components/creator/IncomingOrderList.tsx (models for the list; do not edit); components/dashboard/DashboardShell.tsx

**Build:**
- `convex/schema.ts`: `applications` with its three indexes.
- `convex/lib/config.ts`: `CAMPAIGN_PAGE_SIZE`, `MAX_APPLICATIONS_PER_DAY`, `APPLICATION_PITCH_MAX_CHARS`.
- `convex/applications.ts`:
  - `listOpen({ page })`:
    - Returns `null` unless the caller is an approved creator.
    - Lists `open` campaigns with `applyBy` in the future, through `by_status_and_applyBy`.
    - Each row: title, brief product and category, platforms, default model, the creator's maximum earning (`holdFor`), slots left, apply-by, and whether the caller already applied.
  - `apply({ campaignId, pitch, sampleId?, agreedToTerms: true })`:
    - Creator only, approved, `open`, before `applyBy`.
    - Slots left, meaning fewer campaign orders than `slots` (count 0 until 10.5).
    - One application per creator (`by_campaign_and_creator`, except `withdrawn`).
    - At most `MAX_APPLICATIONS_PER_DAY` per creator in 24 hours.
    - Pitch is trimmed, 1..`APPLICATION_PITCH_MAX_CHARS` long. `sampleId` must be the creator's approved sample.
    - Status `applied`.
  - `withdraw({ applicationId })`: owner only, `applied` only.
  - `listMine()`: the creator's applications, newest first, with the campaign title and status.
- `lib/campaignText.ts`: `CAMPAIGN_CREATOR_TERMS` (text in task-10.0.md).
- `app/creator/campaigns/page.tsx`:
  - Open campaign cards. "Apply" opens the pitch box, an optional sample picker and a checkbox with `CAMPAIGN_CREATOR_TERMS`, which must be ticked.
  - A "My applications" list with Withdraw.
  - "Campaigns" in the creator nav.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/applications.ts, convex/applications.test.ts, lib/campaignText.ts, app/creator/campaigns/page.tsx, components/dashboard/DashboardShell.tsx, docs/v2/STATUS.md
**Data:** `applications` (new); reads `campaigns`, `briefs`, `creatorProfiles`, `sampleVideos`
**Config:** adds `CAMPAIGN_PAGE_SIZE`, `MAX_APPLICATIONS_PER_DAY`, `APPLICATION_PITCH_MAX_CHARS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running; the user signs in as an approved creator for the browser check
**Stop and ask if:** requiring a connected social account seems needed now (it is checked at accept in 10.5, once Phase 9 exists)

**Acceptance:**
- convex-test (`convex/applications.test.ts`):
  - An unapproved creator and a brand get `null` from `listOpen`.
  - A second application to the same campaign is rejected; after `withdraw` a new one is allowed.
  - The eleventh application in 24 hours is rejected.
  - Applying after `applyBy` or to a `closed` campaign is rejected.
  - `agreedToTerms` false is rejected.
  - Another creator's sample is rejected.
- In the browser: the terms checkbox blocks Apply until ticked, and an application shows under "My applications" and can be withdrawn.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.4 Open campaigns and applications — applications table, listOpen/apply/withdraw/listMine with limits, /creator/campaigns with the keep-it-up terms`
**Out of scope:** the brand's applicant list (10.5), rank sorting (10.12), notifications.
