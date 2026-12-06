## 4.8 Order detail page with timeline

**Goal:** both order pages show a live timeline of status changes and the money held, released and refunded, updating on both sides without a reload.

**Reads:** task-4.2.md (phase decisions), tech-stack.md section 7 (statuses); convex/orders.ts (`getMine`), convex/lib/ledger.ts (`ledgerTotals`), convex/schema.ts (`orderEvents` only), convex/orders.test.ts, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx

**Build:**
- `convex/orders.ts`: `getTimeline({ orderId })` query, with the same `null` rules as `getMine`. Returns the order's `_creationTime`, its `orderEvents` oldest first (`to`, `actor`, `createdAt` only) and `money` from `ledgerTotals` (`held`, `released`, `fees`, `refunded`, `remaining`).
- `lib/orderStatus.ts`: frontend helper. `STATUS_LABELS`: a short plain label for every status in section 7 (for example `paid_in_escrow` "Paid, waiting for the creator", `expired` "Expired, brand refunded"). `actorLabel(actor)`: "by the brand", "by the creator", "by admin", "automatically".
- `components/orders/OrderTimeline.tsx`: client component using `getTimeline`. A vertical list with "Order created" at `_creationTime` first, then one line per event: label, local date and time, actor. The current status is highlighted. Orders created before 4.2 have no events and show only "Order created" plus the current status. A money box: "Held in escrow ৳<remaining>", "Released to creator ৳<released>", "Refunded to brand ৳<refunded>", and "Platform fee ৳<fees>"; lines that are 0 are hidden. `null` renders nothing.
- `components/brand/BrandOrderView.tsx` and `components/creator/CreatorOrderView.tsx`: render `OrderTimeline` under the order summary, and use `STATUS_LABELS` for the status line.

**Files:** convex/orders.ts, convex/orders.test.ts, lib/orderStatus.ts, components/orders/OrderTimeline.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, docs/v2/STATUS.md
**Data:** reads `orders`, `orderEvents`, `ledgerEntries`
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** the timeline needs data not in `orderEvents`, `ledgerEntries` or `shipments`, or an admin view seems needed (Phase 6)

**Acceptance:**
- convex-test: after pay and accept, `getTimeline` returns events `awaiting_payment`, `paid_in_escrow`, `in_progress` in order with their actors and `money.held` 1000, `money.remaining` 1000. After decline, `money.refunded` equals the hold. An unrelated brand and a malformed ID get `null`.
- In the browser, with the brand page and creator page open in two windows: the brand pays and the creator's timeline shows "Paid" without a reload; the creator accepts and the brand's timeline updates the same way. Both show "Held in escrow ৳<price>".
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.8 Order detail page with timeline — getTimeline from orderEvents and ledger totals, live OrderTimeline and money box on both order pages`
**Out of scope:** admin activity log (6.4), ledger table view (6.2), order notes (5.9), changing labels on the list pages, notifications (7.3).
