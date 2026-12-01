## 10.5 Applicants, invites and campaign orders

**Goal:** a brand sees each campaign's applicants with their preferred pay model, accepts them or invites a creator from the directory with a per-creator offer, and each one becomes a campaign order waiting for payment.

**Depends on:** 10.3 and 10.4

**Reads:** task-10.0.md (phase decisions); tech-stack.md sections 5 (`orders` Phase 10 fields) and 7 ("Campaign orders"); convex/schema.ts; convex/orders.ts (`create`, model for the duplicate check and `transition` call); convex/orderMachine.ts (`transition`, read only); convex/lib/orderRules.ts (`platformFeeFor`); convex/lib/campaignTerms.ts; convex/applications.ts; convex/campaigns.ts; components/brand/HireForm.tsx (model; do not edit); components/creator/CreatorOrderView.tsx

**Build:**
- `convex/schema.ts`: `orders.campaignId?`, `payModel?`, `terms?` (`campaignTerms`); index `by_campaign`.
- `convex/campaignOrders.ts`:
  - `listApplicants({ campaignId })`:
    - Owner brand only; `null` otherwise.
    - Each `applied` and `accepted` application with: display name, profile ID, `preferredPayModel`, completed orders (0 until 10.12), pitch, and sample ID.
    - Sorted oldest first. 10.12 changes the sort to rank.
  - `offer({ campaignId, profileId, payModel, terms, applicationId? })`:
    - Owner brand; campaign `open`; slots left (campaign orders not `cancelled`, `declined` or `expired`); creator approved.
    - No open order for this creator on the campaign's brief.
    - `checkTerms`. The order is inserted like `orders.create`, with `price` = `holdFor`, `platformFee` = `platformFeeFor(price)`, `orderType` `post_on_page`, and `campaignId`, `payModel` and `terms`. Then `transition` to `awaiting_payment`.
    - With `applicationId`: that application must be `applied` for this campaign and creator; it becomes `accepted` with `orderId`. Without it, the offer is an invite.
  - `reject({ applicationId, note? })`: owner brand, `applied` only, note up to `ORDER_TEXT_MAX_CHARS`.
- `components/brand/CampaignApplicants.tsx`, shown under each campaign on `/brand/campaigns`:
  - Applicant cards with "Prefers: …".
  - "Make an offer" opens the model and terms fields, prefilled with the campaign defaults. When the model differs from the creator's preference, a note says "This creator prefers <model>".
  - Reject with an optional note.
  - "Invite a creator" takes a profile link or ID.
- `CreatorOrderView`: for an order with `payModel`, show the offer (model, terms, maximum earning) and `CAMPAIGN_CREATOR_TERMS` above Accept.

**Files:** convex/schema.ts, convex/campaignOrders.ts, convex/campaignOrders.test.ts, components/brand/CampaignApplicants.tsx, app/brand/campaigns/page.tsx, components/creator/CreatorOrderView.tsx, docs/v2/STATUS.md
**Data:** `orders` (three new optional fields and `by_campaign`); writes `applications` status and `orderId`
**Config:** `ORDER_TEXT_MAX_CHARS`; the 10.1 names through `checkTerms`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running; the user signs in as a brand and a creator for the browser check
**Stop and ask if:** paying for a campaign order seems to need a change to `orders.pay` (it should not: the hold is `price`)

**Acceptance:**
- convex-test (`convex/campaignOrders.test.ts`):
  - Accepting an application with `pay_per_view` ৳5,000 creates an `awaiting_payment` order with price 5,000, fee 1,000 and the terms copied, and marks the application `accepted`.
  - An invite with `fixed_bonus` 7,000 + 3,000 gives price 10,000.
  - The offer past `slots` is rejected. A second offer to the same creator is rejected.
  - Another brand's campaign is rejected.
  - After `orders.pay`, the ledger `hold` equals the price.
- In the browser: the brand sees the applicant's preference, sends an offer with the other model and sees the mismatch note. The creator's order page shows the offer and the terms text.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.5 Applicants, invites and campaign orders — campaign fields on orders, listApplicants/offer/reject, applicant cards with preference note, offer on the creator's order page`
**Out of scope:** what happens after `posted` (10.6 to 10.9), rank sorting (10.12), suggested creators to invite (10.14), bulk offers.
