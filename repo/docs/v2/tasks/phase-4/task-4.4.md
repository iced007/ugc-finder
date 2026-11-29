## 4.4 Simulated checkout

**Goal:** a brand opens an unpaid order at `/brand/orders/<orderId>`, "pays" with a simulated checkout, and the order moves to `paid_in_escrow` with the full price held; an unpaid order can be cancelled.

**Reads:** task-4.2.md (phase decisions), tech-stack.md sections 7 (`awaiting_payment` rows) and 9 (refund rules); convex/orders.ts, convex/orderMachine.ts, convex/lib/ledger.ts, convex/lib/config.ts, convex/orders.test.ts, app/brand/briefs/page.tsx, app/brand/page.tsx (pattern for the role check), components/brand/HireForm.tsx (pattern for a client form with a mutation)

**Build:**
- `convex/orders.ts`: `getMine({ orderId })` query. `null` for a signed-out caller, a malformed ID, or a caller who is neither the order's brand nor its creator. Returns `viewer` (`brand` or `creator`), the order's `_id`, `orderType`, `price`, `platformFee`, `status`, `acceptDeadline`, `deliveryDeadline`, the brief's fields (as in `listForCreator`), the creator's `displayName` and the brand's `businessName`. No user IDs.
- `convex/orders.ts`: `pay({ orderId })` with `requireRole(ctx, ["brand"])`; the order must be the caller's. Calls `transition` to `paid_in_escrow` as `brand` with `acceptDeadline` = now + `ACCEPT_WINDOW_HOURS`. `cancel({ orderId })`: same checks, `transition` to `cancelled` (allowed only from `draft` and `awaiting_payment`).
- `components/brand/BrandOrderView.tsx`: client component using `getMine`. Shows creator, brief title, order type, price and fee. When `awaiting_payment`: the refund rules from section 9 as a short list, a "Pay ৳<price> (test payment, no real money)" button with a pending state, and "Cancel order" with an inline "Are you sure?" confirm. When `paid_in_escrow`: "৳<price> held in escrow. <creator> has until <acceptDeadline> to accept." Other statuses show the status name. `null` shows "Order not found".
- `app/brand/orders/[orderId]/page.tsx`: brand-only (redirect like `app/brand/page.tsx`); renders `BrandOrderView`.
- `app/brand/briefs/page.tsx`: each order row links to its order page; an `awaiting_payment` row also shows a "Pay now" link. A `paid_in_escrow` row reads "Paid — waiting for <creator> to accept".

**Files:** convex/orders.ts, convex/orders.test.ts, components/brand/BrandOrderView.tsx, app/brand/orders/[orderId]/page.tsx, app/brand/briefs/page.tsx, docs/v2/STATUS.md
**Data:** writes `orders`, `ledgerEntries` (through `transition`), `orderEvents`
**Config:** `ACCEPT_WINDOW_HOURS`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** checkout seems to need any payment SDK, card field or key, or `getMine` needs a field not in tech-stack.md section 5

**Acceptance:**
- convex-test: `pay` by the order's brand moves it to `paid_in_escrow`, writes one `hold` of `price` and sets `acceptDeadline` to now + 48 hours. Paying twice, another brand paying and a creator paying are rejected. `cancel` after paying is rejected. `getMine` returns `null` for an unrelated brand and a malformed ID.
- In the browser, a brand opens an order from `/brand/briefs`, taps Pay and sees the "held in escrow" line; `/brand/briefs` then shows "Paid — waiting for <creator> to accept".
- A creator opening `/brand/orders/<orderId>` is redirected.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.4 Simulated checkout — getMine, pay and cancel mutations, /brand/orders/[orderId] with test payment and escrow hold`
**Out of scope:** the accept-window timer (4.7), the timeline (4.8), real payment, a brand orders list page, cancelling after payment.
