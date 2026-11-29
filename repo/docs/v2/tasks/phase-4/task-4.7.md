## 4.7 Scheduled timers: accept window, receipt grace period and delivery deadline

**Goal:** three timers, each refunding or moving the order with no one acting:
- A paid order the creator never answers expires when `acceptDeadline` passes, with a full refund.
- A shipped parcel the brand marked delivered counts as received when `autoReceiveAt` passes, unless the creator confirmed or reported it not received.
- An `in_progress` order expires when `deliveryDeadline` passes, with a full refund.

**Reads:** task-4.2.md (phase decisions), tech-stack.md section 7 (`expired` rows, `shipped` to `received`); convex/orders.ts (`pay`, `accept`), convex/shipments.ts (`updateStage`, `confirmReceived`, `receiveShipment`), convex/orderMachine.ts, convex/shipments.test.ts (model for tests), https://docs.convex.dev/scheduling/scheduled-functions and the scheduled functions part of https://docs.convex.dev/testing/convex-test

**Build:**
- `convex/orderTimers.ts`, three internal mutations. Each one first rechecks the order, and does nothing if any condition fails (the order was already accepted, received, moved on or deleted):
  - `expireAcceptWindow({ orderId })`: if the order is still `paid_in_escrow` and `acceptDeadline` is at or before now, `transition` to `expired` as `system`.
  - `autoReceive({ orderId })`: if the order is still `shipped`, and its shipment has `autoReceiveAt` at or before now, no `problemReportedAt` and no `receivedAt`, call `receiveShipment(ctx, order, shipment, "system")`, then schedule `expireDelivery`.
  - `expireDelivery({ orderId })`: if the order is still `in_progress` and `deliveryDeadline` is at or before now, `transition` to `expired` as `system`.
- `convex/orders.ts`:
  - `pay` schedules `expireAcceptWindow` with `ctx.scheduler.runAt(acceptDeadline, …)`.
  - `accept` schedules `expireDelivery` at `deliveryDeadline` when it moves the order to `in_progress`.
- `convex/shipments.ts`:
  - `updateStage` schedules `autoReceive` at `autoReceiveAt` when it sets that field.
  - `confirmReceived` schedules `expireDelivery` at `deliveryDeadline`.
- No scheduled function IDs are stored. Each handler rechecks status and times, so a stale run is harmless.

**Files:** convex/orderTimers.ts, convex/orderTimers.test.ts, convex/orders.ts, convex/shipments.ts, docs/v2/STATUS.md
**Data:** writes `orders`, `shipments`, `ledgerEntries` and `orderEvents` through `transition` and `receiveShipment`
**Config:** `ACCEPT_WINDOW_HOURS` (through `acceptDeadline`), `RECEIPT_GRACE_HOURS` (through `autoReceiveAt`), `MIN_DELIVERY_DAYS` (through `deliveryDeadline`)
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a timer needs to be cancelled or paused (disputes are Phase 5 and 6), or a cron seems needed instead of `runAt`

**Acceptance (convex-test in convex/orderTimers.test.ts with fake timers):**
- Accept window:
  - A paid order left unanswered is `expired` after 48 hours, with a `refund` equal to the hold and an `orderEvents` row with actor `system`.
  - An order accepted before the window ends is not changed when `expireAcceptWindow` runs.
- Receipt grace period:
  - A parcel marked `delivered` with no creator answer is received 24 hours later and ends in `in_progress`, with `received` and `in_progress` events by `system`.
  - A parcel the creator reported not received is not changed.
  - A parcel the creator already confirmed is not changed.
- Delivery deadline:
  - An `in_progress` order is `expired` with a full refund after its `deliveryDeadline`. Test this for both the accept path and the auto-received path.
  - An order moved on to `draft_submitted` (set directly in the test) is not changed.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.7 Scheduled timers: accept window and delivery deadline — expireAcceptWindow, autoReceive and expireDelivery scheduled from pay, accept, updateStage and confirmReceived; idempotent checks`
**Out of scope:** auto-approve and auto-confirm timers and reminders (5.7), pausing on dispute, notifications, UI changes.
