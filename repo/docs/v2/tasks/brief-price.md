# Brief price and price offers

Fixes the to-do item "Brands cannot set price for their briefs". Owner decisions (2026-12-16):

- A brief may carry an optional price, within `PRICE_MIN_TAKA` to `PRICE_MAX_TAKA`. Campaign briefs never use it (campaign terms set their pay).
- A direct hire starts as a price **offer**, before any payment. The hire form starts at the brief's price (the creator's `pricePerVideo` when the brief has none) and the brand may change it for that creator.
- Both sides negotiate: the other side accepts, counters with a new price, or declines (creator) / withdraws (brand). Each side may counter at most `OFFER_MAX_COUNTERS` (3) times. Each offer or counter must be answered within `OFFER_REPLY_HOURS` (24) or the order expires.
- Once both agree, the brand has `PAY_WINDOW_HOURS` (24) to pay, or the order expires. No money moves before payment.
- After payment, work starts at once: the creator already agreed, so there is no second accept step. Orders paid before this change keep the creator's accept step (B.14).
- Website only. The iOS app shows the new status label and points creators to the website (owner decision 2026-12-15: website first).

State machine and data: tech-stack.md sections 4, 5 (`briefs.price`, `orders` offer fields) and 7 (`offered` rows). Campaign orders are not changed.

## NP.1 Brief price

**Goal:** a brand can set an optional price on a direct-hire brief and sees it on its briefs list.

**Reads:** tech-stack.md sections 4 and 5 (`briefs`), convex/lib/config.ts (`PRICE_MIN_TAKA`, `PRICE_MAX_TAKA`).

**Build:**
- convex/schema.ts: `briefs.price: v.optional(v.number())`.
- convex/briefs.ts: `create` takes optional `price`; whole taka within the limits, else a ConvexError. `listMine` and `getMine` return it.
- lib/validation/brief.ts and components/brand/BriefForm.tsx: optional "Your price (৳)" field in the brief form, with help text "Creators see this as your offer. Leave blank to pay each creator their own price." Blank sends no price.
- app/brand/briefs/page.tsx: the brief row shows "Offer ৳N" when set.
- convex/briefs.test.ts: price saved; blank saves none; below min, above max and non-integer rejected.

**Files:** convex/schema.ts, convex/briefs.ts, convex/briefs.test.ts, lib/validation/brief.ts, components/brand/BriefForm.tsx, app/brand/briefs/page.tsx, docs/v2/STATUS.md

**Data:** `briefs.price?` (tech-stack.md section 5). **Config:** `PRICE_MIN_TAKA`, `PRICE_MAX_TAKA` (existing). **Allowed new dependencies:** none. **Manual steps:** keep `npx convex dev` running.

**Stop and ask if:** components/brand/CampaignForm.tsx would need a change (campaign briefs never send a price).

**Acceptance:**
- `npm test` passes, with the new briefs tests.
- The brief form saves with and without a price; the briefs list shows "Offer ৳N" only for priced briefs (needs sign-in).
- Field usable at 360px; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `NP.1 Brief price — optional briefs.price within the creator price limits, brief form field, list label`

**Out of scope:** offers (NP.2 onward), showing brief prices to creators outside an order.

## NP.2 Offer status in the order machine

**Goal:** the order machine knows the `offered` status, its moves and the pay window, and every status label map covers it.

**Reads:** tech-stack.md sections 4, 5 (`orders`) and 7 (Statuses, Transitions, "Price offers"), convex/orderMachine.ts, convex/users.ts (`deleteMine` unpaid filter only).

**Build:**
- convex/lib/config.ts: `OFFER_REPLY_HOURS = 24`, `OFFER_MAX_COUNTERS = 3`, `PAY_WINDOW_HOURS = 24`.
- convex/schema.ts: status `offered`; `orders` fields `offerBy?`, `offerExpiresAt?`, `brandCounters?`, `creatorCounters?`, `agreedAt?`, `payDeadline?` (section 5).
- convex/orderMachine.ts: the section 7 rows for `offered` (including `offered` to `offered`), `awaiting_payment` to `expired` (system), and `system` as an actor on `paid_in_escrow` to `in_progress` / `awaiting_shipment`. `transition`'s `fields` accepts the new order fields and `price` and `platformFee`. No ledger effect for any of these (nothing is held).
- convex/users.ts: `offered` counts as unpaid in `deleteMine`.
- convex/lib/orderTurn.ts (added 2026-12-16, owner approved): `offered` is the turn of the side that did not make the offer (`offerBy`), label "Answer offer", deadline `offerExpiresAt`; `awaiting_payment` with `payDeadline` uses it as its deadline.
- lib/orderStatus.ts (web) and apps/mobile/lib/orderText.ts: `offered` label "Price offer" and tone `attention` (or the nearest existing tone). `declined` and `expired` read "Declined" and "Expired" (no longer "…, brand refunded"), because an offer that ends this way held no money (owner request 2026-12-16).
- convex/orderMachine.test.ts: each new row allowed for its actor and refused for others; the moves write no ledger entries.

**Files:** convex/lib/config.ts, convex/schema.ts, convex/orderMachine.ts, convex/orderMachine.test.ts, convex/users.ts, convex/lib/orderTurn.ts, lib/orderStatus.ts, apps/mobile/lib/orderText.ts, docs/v2/STATUS.md

**Data:** `orders.status` `offered` and the offer fields (section 5). **Config:** the three names above. **Allowed new dependencies:** none. **Manual steps:** keep `npx convex dev` running.

**Stop and ask if:** an existing test needs a changed expectation, other than adding `offered`.

**Acceptance:**
- `npm test` passes, with the new orderMachine tests.
- `npm run typecheck` (web and mobile) and `npm run lint` pass.

**STATUS line:** `NP.2 Offer status — offered status and rows, pay-window expiry, system start after payment, labels`

**Out of scope:** the mutations and timers (NP.3), UI (NP.4, NP.5).

## NP.3 Offer mutations and timers

**Goal:** a brand's hire creates a price offer that both sides can answer, and agreed, paid orders start on their own.

**Reads:** tech-stack.md sections 4 and 7 ("Price offers"), convex/orders.ts, convex/orderTimers.ts, convex/orders.test.ts (patterns).

**Build:**
- `orders.create` takes `price` (whole taka, `PRICE_MIN_TAKA` to `PRICE_MAX_TAKA`); moves `draft` to `offered` with `offerBy: "brand"`, `offerExpiresAt`, and schedules `orderTimers.expireOffer`.
- Mutations, each checking the order is the caller's, is `offered` and `offerExpiresAt` has not passed; `acceptOffer` and `counterOffer` also need `offerBy` to be the other side: `acceptOffer` (either side; to `awaiting_payment` with `agreedAt`, `payDeadline`, schedules `orderTimers.expirePayWindow`), `counterOffer({ orderId, price })` (either side; new price differs from the current one and the side's count is under `OFFER_MAX_COUNTERS`; `offered` to `offered` with new `price`, `platformFee`, `offerBy`, `offerExpiresAt`, count + 1; reschedules expiry), `declineOffer` (creator, any time while `offered`; to `declined`), `withdrawOffer` (brand, any time while `offered`; to `cancelled`). `pay` is refused after `payDeadline`.
- For `keep` and `return_required` briefs the creator needs phone and shipping address before accepting or countering (same message as `accept`).
- `holdOrder`: an order with `agreedAt` moves on at once as `system` (same start as `accept`: `deliveryDeadline` and its timer, or `awaiting_shipment`); no `acceptDeadline`. Share that start code with `accept`.
- convex/orderTimers.ts: `expireOffer` and `expirePayWindow` recheck status and time, then move to `expired` as `system`.
- `getMine` and `listForCreator` return `offerBy`, `offerExpiresAt`, `payDeadline` and the counters left for the caller.
- convex/orders.test.ts: create offers; turn order enforced; accept, counter (price and fee update; cap), decline, withdraw; both expiries; agreed order paid starts `in_progress` (and `awaiting_shipment` for `keep`) with no accept step; old paid order without `agreedAt` still needs `accept`.

**Files:** convex/orders.ts, convex/orderTimers.ts, convex/orders.test.ts, convex/orderTimers.test.ts and convex/shipments.test.ts (setup helpers only: their orders are made the pre-NP way, added 2026-12-16 with owner approval), docs/v2/STATUS.md

**Data:** none new. **Config:** `OFFER_REPLY_HOURS`, `OFFER_MAX_COUNTERS`, `PAY_WINDOW_HOURS`, `PRICE_MIN_TAKA`, `PRICE_MAX_TAKA`. **Allowed new dependencies:** none. **Manual steps:** none.

**Stop and ask if:** convex/payments.ts needs a change for SSLCommerz-paid orders to start (it should only call `holdOrder`).

**Acceptance:**
- `npm test` passes, with the new tests above.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `NP.3 Offer mutations — create as offer, accept, counter with cap, decline, withdraw, offer and pay timers, start on payment`

**Out of scope:** UI; campaign orders.

## NP.4 Brand offer UI

**Goal:** the brand sets the offer price when hiring and answers the creator's counters on the order page.

**Reads:** tech-stack.md section 7 ("Price offers"), docs/v2/brand.md, components/brand/HireForm.tsx, app/brand/hire/[profileId]/page.tsx, components/brand/BrandOrderView.tsx.

**Build:**
- lib/validation/offer.ts: Zod schema for a price in whole taka within the limits.
- components/orders/OfferPanel.tsx: shows the current price, who offered it, "Reply within" countdown and counters left; for the side whose turn it is: Accept, Counter (price field) and Withdraw or Decline (from props); for the other side "Waiting for <name> to reply". Mutation errors shown inline.
- HireForm and its page: price field, prefilled with the chosen brief's price or the creator's price; shows "<creator>'s price: ৳N" and a note when the offer is lower; fee line uses the entered price; sends `price`. Button "Send offer".
- BrandOrderView: OfferPanel for `offered`; for `awaiting_payment` with `payDeadline`, "Pay by <time>".

**Files:** lib/validation/offer.ts, components/orders/OfferPanel.tsx, components/brand/HireForm.tsx, app/brand/hire/[profileId]/page.tsx, components/brand/BrandOrderView.tsx, docs/v2/STATUS.md

**Data:** none. **Config:** `PRICE_MIN_TAKA`, `PRICE_MAX_TAKA`, `PLATFORM_FEE_PERCENT`. **Allowed new dependencies:** none. **Manual steps:** none.

**Stop and ask if:** a query needs a field NP.3 does not return.

**Acceptance:**
- Hire form prefills the brief price, or the creator's price for a brief without one; a below-limit price shows an error (needs sign-in).
- The brand sees and answers a creator counter; the panel shows the countdown (needs sign-in and a creator account).
- Usable at 360px with 44px tap targets; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `NP.4 Brand offer UI — price in the hire form, shared OfferPanel, pay-by time`

**Out of scope:** creator pages (NP.5), editing the brief price after creation.

## NP.5 Creator offer UI

**Goal:** a creator answers a brand's offer on the website, and the app points them there.

**Reads:** tech-stack.md section 7 ("Price offers"), docs/v2/brand.md, components/orders/OfferPanel.tsx, components/creator/CreatorOrderView.tsx, components/creator/IncomingOrderList.tsx, apps/mobile/app/(creator)/orders/index.tsx.

**Build:**
- CreatorOrderView: OfferPanel for `offered` with Accept, Counter and Decline; copy says work starts once the brand pays. The accept-step block stays only for `paid_in_escrow` orders without `agreedAt`.
- IncomingOrderList: `offered` rows show the price and "Reply within …" (or "Waiting for the brand"); `awaiting_payment` rows with `payDeadline` show "Brand pays by …".
- apps/mobile orders list: `offered` rows show "Answer this offer on jora.bd".

**Files:** components/creator/CreatorOrderView.tsx, components/creator/IncomingOrderList.tsx, apps/mobile/app/(creator)/orders/index.tsx, docs/v2/STATUS.md

**Data:** none. **Config:** none. **Allowed new dependencies:** none. **Manual steps:** none.

**Stop and ask if:** OfferPanel needs a change (it belongs to NP.4).

**Acceptance:**
- A creator accepts, counters and declines an offer; after the brand pays an agreed offer, the order shows "In progress" with no accept button (needs sign-in).
- Usable at 360px with 44px tap targets; `npm run typecheck` (web and mobile) and `npm run lint` pass.

**STATUS line:** `NP.5 Creator offer UI — answer offers on the order page, offer rows in the list, app hint`

**Out of scope:** offer screens in the iOS app (parked).
