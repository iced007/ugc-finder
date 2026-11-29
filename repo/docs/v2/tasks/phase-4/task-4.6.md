## 4.6 Shipment tracking: courier, tracking number, receipt confirmation

**Goal:** for `keep` and `return_required` orders, the brand picks Pathao, Steadfast or RedX and enters the courier's tracking details. Both sides get a button to the courier's official tracking page. The brand updates the parcel's progress by hand. The creator confirms receipt or reports "not received", and receipt moves the order to `in_progress` with the delivery deadline counted from then.

**Reads:** task-4.2.md (phase decisions, courier tracking, delivery deadline rule), tech-stack.md sections 5 (`shipments`), 7 (`awaiting_shipment`, `shipped`, `received` rows) and 9 (physical products); convex/orders.ts (`getMine`, `accept`), convex/orderMachine.ts, convex/lib/orderRules.ts, convex/lib/roles.ts, convex/lib/config.ts, convex/orders.test.ts (model for tests), components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx

**Build:**
- `convex/lib/couriers.ts`: plain TypeScript, no Convex imports. `COURIERS`: `pathao` (label "Pathao Courier", portal `https://merchant.pathao.com/tracking`, needs a consignment ID and the recipient's phone), `steadfast` ("Steadfast", `https://steadfast.com.bd/tracking`, a tracking code or a tracking link), `redx` ("RedX", `https://redx.com.bd/`, a tracking ID). `TRACKING_STAGES`: `picked_up`, `in_transit`, `out_for_delivery`, `delivered`, with labels. `normalizeBdPhone(input)`: accepts `01XXXXXXXXX` or `+8801XXXXXXXXX` (operator digit 3 to 9) and returns the 11-digit form or `null`.
- `convex/schema.ts`: `shipments` as in section 5 (fields set in 4.2). `courier` and `stage` are `v.union`s of the ids above. Index `by_order`.
- `convex/shipments.ts`, brand side, each with `requireRole(ctx, ["brand"])` on the caller's own order:
  - `markShipped({ orderId, courier, trackingNumber, recipientPhone?, trackingLink? })`. Trim inputs. `trackingNumber` is 1 to `SHIPMENT_TEXT_MAX_CHARS` letters, digits or hyphens. `recipientPhone` is required for `pathao` (checked with `normalizeBdPhone`) and rejected for the others. `trackingLink` is optional for `steadfast` only and must be an https link on `steadfast.com.bd`. Reject a second shipment. Insert with `stage: "picked_up"`, `stages: [{ stage, at }]` and `shippedAt`, then `transition` to `shipped` as `brand`.
  - `updateStage({ orderId, stage })`: only while the order is `shipped`, forward only (no going back or repeating a stage), and appended to `stages`. Reaching `delivered` sets `autoReceiveAt` = now + `RECEIPT_GRACE_HOURS`, unless the creator has already reported a problem. 4.7 adds the timer.
  - `cancelBeforeShipping({ orderId })`: `transition` to `cancelled` (from `awaiting_shipment` only). The machine refunds the hold.
- `convex/shipments.ts`, creator side, each with `requireRole(ctx, ["creator"])` on an order sent to the caller:
  - `confirmReceived({ orderId })`: allowed at any stage while the order is `shipped`. Calls `receiveShipment(ctx, order, shipment, "creator")`.
  - `reportNotReceived({ orderId })`: only after the `delivered` stage and before receipt. Sets `problemReportedAt` and clears `autoReceiveAt`.
- `convex/shipments.ts`, shared:
  - Exported helper `receiveShipment(ctx, order, shipment, actor)`: sets `receivedAt`, clears `autoReceiveAt`, then calls `transition` to `received` as `actor` and to `in_progress` as `system`, with `deliveryDeadline` from `deliveryDeadlineFrom(brief.deadline, receivedAt)`. 4.7 reuses it.
  - `getForOrder({ orderId })` query: every shipment field except `orderId`, for the order's brand or creator only. Returns `null` for anyone else, for a malformed ID, or when there is no shipment.
- `components/orders/ShipmentPanel.tsx` (props `orderId`, `status`, `viewer`):
  - Brand at `awaiting_shipment`: a courier picker that shows only that courier's fields, with inline errors and a "Mark as shipped" button. Also "Cancel order (full refund)" with an inline confirm.
  - Both sides once shipped: the courier name, tracking details with a Copy button each, and "Track on <courier>". The button opens `trackingLink` if one was given, otherwise the portal, in a new tab with `rel="noopener noreferrer"`. Show the stage list with dates, and a line saying progress is updated by the brand.
  - Brand while `shipped`: "Update progress" with only the next stages.
  - Creator while `shipped`: "I received the product". After `delivered`, the creator also sees "Not received yet" and the auto-confirm time: "Confirms automatically on <autoReceiveAt>".
  - Problem reported: the brand sees "The creator says it hasn't arrived. Check with <courier>."
  - Every button has a pending state and shows server errors.
- `components/brand/BrandOrderView.tsx` and `components/creator/CreatorOrderView.tsx`: render `ShipmentPanel` for `keep` and `return_required` orders from `awaiting_shipment` on.
- `docs/v2/tech-stack.md`: section 5, mark the `shipments` row built.

**Files:** convex/lib/couriers.ts, convex/schema.ts, convex/shipments.ts, convex/shipments.test.ts, components/orders/ShipmentPanel.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** `shipments` (new), index `by_order`. Writes `orders`, `ledgerEntries` and `orderEvents` through `transition`.
**Config:** `SHIPMENT_TEXT_MAX_CHARS`, `RECEIPT_GRACE_HOURS`, `MIN_DELIVERY_DAYS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** reading parcel status automatically seems needed (courier APIs, the courier websites or an aggregator), a courier beyond these three is needed, or the work goes past 300 changed lines (propose a split)

**Acceptance:**
- convex-test, `markShipped`:
  - Pathao with a valid phone stores the shipment and moves the order to `shipped`.
  - Each of these is rejected: Pathao without a phone or with `12345`, a phone on RedX, a `trackingLink` on another domain, a second call, a creator caller, a `none` order.
- convex-test, progress and receipt:
  - `updateStage` rejects going back from `in_transit` to `picked_up`.
  - Reaching `delivered` sets `autoReceiveAt` 48 hours ahead.
  - `reportNotReceived` before `delivered` is rejected; after it, it clears `autoReceiveAt`.
  - `confirmReceived` ends in `in_progress`, with `deliveryDeadline` counted from receipt and `orderEvents` for `received` and `in_progress`.
  - `cancelBeforeShipping` refunds the full hold, and is rejected after shipping.
  - `getForOrder` returns `null` for an unrelated brand.
- In the browser, with a `keep` order:
  - The brand ships it with Steadfast. The creator sees the tracking code, and "Track on Steadfast" opens the official page in a new tab.
  - The brand moves it to `delivered`, and the creator sees the auto-confirm time.
  - The creator taps "I received the product", and both pages show the order in progress.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.6 Shipment tracking: courier, tracking number, receipt confirmation — Pathao/Steadfast/RedX details with official tracking links, brand-updated stages, receipt or not-received from the creator, ShipmentPanel on both order pages`
**Out of scope:** reading courier status automatically (courier APIs, tracking pages or aggregators), the auto-receive and delivery-deadline timers (4.7), return shipping, settling a "not received" report (6.3), deposits (7.6).
