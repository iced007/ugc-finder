## 4.7 Scheduled timers: accept window and delivery deadline

**Goal:** a paid order the creator never answers expires when `acceptDeadline` passes, and an `in_progress` order expires when `deliveryDeadline` passes; both refund the brand in full.

**Reads:** task-4.2.md (phase decisions), tech-stack.md section 7 (`expired` rows); convex/orders.ts (`pay`, `accept`), convex/shipments.ts (`confirmReceived`), convex/orderMachine.ts, convex/orders.test.ts (model for tests), https://docs.convex.dev/scheduling/scheduled-functions and the scheduled functions part of https://docs.convex.dev/testing/convex-test

**Build:**
- `convex/orderTimers.ts`: `expireAcceptWindow({ orderId })` internal mutation. If the order is still `paid_in_escrow` and `acceptDeadline` is at or before now, `transition` to `expired` as `system`; otherwise do nothing (already accepted, declined or gone).
- `convex/orderTimers.ts`: `expireDelivery({ orderId })` internal mutation. If the order is still `in_progress` and `deliveryDeadline` is at or before now, `transition` to `expired` as `system`; otherwise do nothing.
- `convex/orders.ts`: `pay` schedules `expireAcceptWindow` with `ctx.scheduler.runAt(acceptDeadline, …)`. `accept` schedules `expireDelivery` at `deliveryDeadline` when it moves to `in_progress`.
- `convex/shipments.ts`: `confirmReceived` schedules `expireDelivery` at `deliveryDeadline`.
- No scheduled function IDs are stored; each handler rechecks status and deadline, so a stale run is harmless.

**Files:** convex/orderTimers.ts, convex/orderTimers.test.ts, convex/orders.ts, convex/shipments.ts, docs/v2/STATUS.md
**Data:** writes `orders`, `ledgerEntries`, `orderEvents` through `transition`
**Config:** `ACCEPT_WINDOW_HOURS` (read through `acceptDeadline`), `MIN_DELIVERY_DAYS` (through `deliveryDeadline`)
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a timer needs to be cancelled or paused (disputes are Phase 5 and 6), or a cron seems needed instead of `runAt`

**Acceptance (convex-test in convex/orderTimers.test.ts with fake timers):**
- A paid order left unanswered is `expired` after 48 hours with a `refund` equal to the hold and an `orderEvents` row with actor `system`.
- An order accepted before the window ends is not changed when `expireAcceptWindow` runs.
- An `in_progress` order (accepted, and shipped-then-received) is `expired` with a full refund after its `deliveryDeadline`; one moved on to `draft_submitted` (set directly in the test) is not changed.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.7 Scheduled timers: accept window and delivery deadline — expireAcceptWindow and expireDelivery scheduled from pay, accept and confirmReceived; idempotent checks`
**Out of scope:** auto-approve and auto-confirm timers and reminders (5.7), pausing on dispute, notifications, UI changes.
