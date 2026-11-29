## 4.5 Creator accepts or declines within the accept window

**Goal:** a creator opens a paid order at `/creator/orders/<orderId>` and accepts or declines it before `acceptDeadline`; declining refunds the brand in full.

**Reads:** task-4.2.md (phase decisions, delivery deadline rule), tech-stack.md section 7 (`paid_in_escrow` rows); convex/orders.ts (`getMine`, `pay`), convex/orderMachine.ts, convex/lib/orderRules.ts, convex/lib/config.ts, convex/orders.test.ts, components/creator/IncomingOrderList.tsx, app/creator/page.tsx (pattern for the role check), components/brand/BrandOrderView.tsx (pattern for the order view)

**Build:**
- `convex/lib/orderRules.ts`: `deliveryDeadlineFrom(briefDeadline, startAt)` = the later of `briefDeadline` and `startAt + MIN_DELIVERY_DAYS` days.
- `convex/orders.ts`: `accept({ orderId })` with `requireRole(ctx, ["creator"])`; the order must be sent to the caller and be `paid_in_escrow`; after `acceptDeadline` throw "The accept window has closed." Brief product type `none` or `reimbursed`: `transition` to `in_progress` as `creator` with `deliveryDeadline` from `deliveryDeadlineFrom(brief.deadline, now)`. `keep` or `return_required`: `transition` to `awaiting_shipment`.
- `convex/orders.ts`: `decline({ orderId })`: same checks, `transition` to `declined` (the machine refunds the hold).
- `components/creator/CreatorOrderView.tsx`: client component using `getMine`. Shows brand, brief, order type and "You receive ৳<price − platformFee>". When `paid_in_escrow`: "Accept by <acceptDeadline>", an Accept button and a Decline button with an inline "Are you sure? The brand gets a full refund." confirm, both with pending states and server errors under them. After accepting: `in_progress` shows "Due <deliveryDeadline>"; `awaiting_shipment` shows "Waiting for the brand to ship the product". `declined` shows "You declined this order". `null` shows "Order not found".
- `app/creator/orders/[orderId]/page.tsx`: creator-only (redirect like `app/creator/page.tsx`); renders `CreatorOrderView`.
- `components/creator/IncomingOrderList.tsx`: each card links to its order page. `paid_in_escrow` reads "Paid — accept by <date>". Show the "You can accept or decline once the brand has paid." note only on `awaiting_payment` cards.

**Files:** convex/lib/orderRules.ts, convex/orders.ts, convex/orders.test.ts, components/creator/CreatorOrderView.tsx, app/creator/orders/[orderId]/page.tsx, components/creator/IncomingOrderList.tsx, docs/v2/STATUS.md
**Data:** writes `orders`, `ledgerEntries` and `orderEvents` through `transition`
**Config:** `MIN_DELIVERY_DAYS`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** accepting seems to need a field not in tech-stack.md section 5, or the creator needs to counter-offer or message the brand

**Acceptance:**
- convex-test: accepting a `none` order sets `in_progress` and `deliveryDeadline` = the later of the brief deadline and now + 3 days; a `keep` order goes to `awaiting_shipment` with no `deliveryDeadline`. Declining writes a `refund` of 1000 for a ৳1000 order. Another creator, a brand, an unpaid order and a call after `acceptDeadline` are each rejected.
- In the browser, the creator sees "Paid — accept by <date>" on `/creator/orders`, opens the order, accepts and sees the next step; a declined order shows "You declined this order".
- A brand opening `/creator/orders/<orderId>` is redirected.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.5 Creator accepts or declines within the accept window — accept/decline mutations, delivery deadline rule, /creator/orders/[orderId] with accept and decline`
**Out of scope:** the expiry timer (4.7), shipping (4.6), draft upload (5.1), reasons for declining, notifications (7.3).
