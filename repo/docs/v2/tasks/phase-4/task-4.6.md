## 4.6 Shipment tracking: courier, tracking number, receipt confirmation

**Goal:** for `keep` and `return_required` orders, the brand adds a courier and tracking number, the creator confirms receipt, and the order moves to `in_progress` with the delivery deadline counted from receipt.

**Reads:** task-4.2.md (phase decisions, delivery deadline rule), tech-stack.md sections 5 (`shipments`), 7 (`awaiting_shipment`, `shipped`, `received` rows) and 9 (physical products); convex/orders.ts (`getMine`, `accept`), convex/orderMachine.ts, convex/lib/orderRules.ts, convex/lib/roles.ts, convex/lib/config.ts, convex/orders.test.ts (model for tests), components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx

**Build:**
- `convex/schema.ts`: `shipments` as in section 5, index `by_order`.
- `convex/shipments.ts`: `markShipped({ orderId, courier, trackingNumber })` with `requireRole(ctx, ["brand"])`; the order must be the caller's. Trim both; each 1 to `SHIPMENT_TEXT_MAX_CHARS` characters. Reject if a shipment already exists. Insert with `shippedAt`, then `transition` to `shipped` as `brand`.
- `convex/shipments.ts`: `confirmReceived({ orderId })` with `requireRole(ctx, ["creator"])`; the order must be sent to the caller. Patch `receivedAt`, `transition` to `received` as `creator`, then to `in_progress` as `system` with `deliveryDeadline` from `deliveryDeadlineFrom(brief.deadline, receivedAt)`, all in one mutation.
- `convex/shipments.ts`: `cancelBeforeShipping({ orderId })`: brand owner, `transition` to `cancelled` (from `awaiting_shipment` only; the machine refunds the hold). `getForOrder({ orderId })` query: `courier`, `trackingNumber`, `shippedAt`, `receivedAt` for the order's brand or creator; `null` for anyone else, a malformed ID or no shipment.
- `components/orders/ShipmentPanel.tsx`: props `orderId`, `status`, `viewer`. Brand at `awaiting_shipment`: courier and tracking fields with inline errors, "Mark as shipped", and "Cancel order (full refund)" with an inline confirm. Both sides once shipped: courier, tracking number and shipped date. Creator at `shipped`: "I received the product". After receipt: "Received <date>". Pending states and server errors on every button.
- `components/brand/BrandOrderView.tsx` and `components/creator/CreatorOrderView.tsx`: render `ShipmentPanel` for `keep` and `return_required` orders from `awaiting_shipment` on.
- `docs/v2/tech-stack.md`: section 5, `shipments` row built.

**Files:** convex/schema.ts, convex/shipments.ts, convex/shipments.test.ts, components/orders/ShipmentPanel.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** `shipments` (new), index `by_order`; writes `orders`, `ledgerEntries`, `orderEvents` through `transition`
**Config:** `SHIPMENT_TEXT_MAX_CHARS`, `MIN_DELIVERY_DAYS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** a courier list, tracking links or return shipping for `return_required` items seems needed

**Acceptance:**
- convex-test: `markShipped` on an `awaiting_shipment` order stores the shipment and sets `shipped`; a second call, a creator caller, an empty tracking number and a `none` order are rejected. `confirmReceived` sets `receivedAt` and ends in `in_progress` with `deliveryDeadline` from receipt, writing `orderEvents` for `received` and `in_progress`. `cancelBeforeShipping` refunds the full hold; after shipping it is rejected. `getForOrder` returns `null` for an unrelated brand.
- In the browser, with a `keep` order: the brand ships it, the creator sees the courier and tracking number and taps "I received the product", and both pages show the order in progress.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.6 Shipment tracking: courier, tracking number, receipt confirmation — shipments table, ship, receive and cancel-before-shipping mutations, ShipmentPanel on both order pages`
**Out of scope:** the delivery-deadline timer (4.7), return shipping, courier APIs, lost-item claims, deposits (7.6).
