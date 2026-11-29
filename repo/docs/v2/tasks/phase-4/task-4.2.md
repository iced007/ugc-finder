# Phase 4: Simulated escrow and state machine

Goal of the phase: the money flow works without real money. See [roadmap](../../roadmap.md#phase-4-simulated-escrow-and-state-machine-m).

Decisions behind this phase (read once; each spec repeats what it needs):

- **One spec per task, no subtasks.** Each task ticks its own line in `docs/v2/STATUS.md`. 4.1 (test runner) is done.
- **Order:** 4.2 machine, 4.3 ledger, 4.4 checkout, 4.5 accept/decline, 4.6 shipment, 4.7 timers, 4.8 timeline. One per session.
- **Actors.** The machine takes an actor: a role (`brand`, `creator`, `admin`) or `system` for scheduled and chained moves ("auto" in tech-stack.md section 7). Callers still check that the user owns the order.
- **Status history.** Every transition writes an `orderEvents` row. 4.8 builds the timeline from it; 6.4 reuses it for the activity log. This adds a table to tech-stack.md section 5.
- **Delivery deadline.** `deliveryDeadline` = the later of the brief's `deadline` and the start time (acceptance, or receipt for shipped products) plus `MIN_DELIVERY_DAYS`. The brand's date is kept, but the creator always gets at least that many days.
- **Courier tracking is manual.** The brand picks Pathao, Steadfast or RedX and enters the tracking details. Both sides get a link to the courier's official tracking page, and the brand updates the parcel's progress by hand. Once the brand marks it delivered, the creator has `RECEIPT_GRACE_HOURS` to confirm or report "not received"; with no answer, the order moves on automatically (`shipped` to `received` as `system`). Pathao, Steadfast and RedX status APIs need each brand's own merchant keys, so the app does not call them.
- **Disputes.** Moves into `disputed` are in the table now; moves out of it (refund, back to the earlier status, release) wait for 6.3, which needs to store the earlier status.
- **Order pages.** 4.4 adds `/brand/orders/[orderId]`, 4.5 adds `/creator/orders/[orderId]`; 4.6 and 4.8 add to both.

## 4.2 State machine module with tests for every transition and role

**Goal:** `convex/orderMachine.ts` holds every Phase 4 and 5 transition from tech-stack.md section 7, checks status, actor, order type and product type, logs each move, and has a test for every row.

**Reads:** tech-stack.md sections 4, 5 (`orders`, `briefs`) and 7; convex/orderMachine.ts, convex/lib/roles.ts (`Role`), convex/lib/config.ts, convex/orders.ts (`create` calls `transition`), convex/orders.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `orderEvents` table: `orderId` (`v.id("orders")`), `from` and `to` (same status union as `orders.status`; reuse one validator), `actor` (`v.union` of `brand`, `creator`, `admin`, `system`), `createdAt`. Index `by_order`.
- `convex/orderMachine.ts`: export `OrderActor = Role | "system"`. Each table row has `from`, `to`, `actors[]`, and optional `orderTypes[]` and `productTypes[]`. Add every row in section 7 except those leaving `disputed`. "Brand or auto" rows list `brand` and `system`; `received` to `in_progress` is `system` only. `shipped` to `received` lists `creator` and `system` (auto-receive after the grace period). Load the brief only for rows with `productTypes`. `draft_submitted`/`delivered` to `revision_requested` also needs `revisionsUsed < MAX_FREE_REVISIONS`.
- `transition(ctx, orderId, to, actor, fields?)`: `fields` may set `acceptDeadline`, `deliveryDeadline`, `autoApproveAt`, `revisionsUsed` in the same patch. Any move not in the table (wrong status, actor, order type, product type or revision count) throws "This order can't move from <from> to <to>." On success insert an `orderEvents` row. Keep `isOpenStatus` as it is. Update the doc comment: 4.3 adds ledger effects, 6.3 adds moves out of `disputed`.
- `convex/orders.test.ts`: the 3.2a test "`awaiting_payment` to `paid_in_escrow` throws" becomes valid; change it to assert that a creator making that move throws.
- `docs/v2/tech-stack.md`: section 4, rename `acceptWindowHours`, `autoApproveDays`, `maxFreeRevisions`, `upfrontPercent`, `stayUpDays` to UPPER_SNAKE names and add `MIN_DELIVERY_DAYS` (3), `SHIPMENT_TEXT_MAX_CHARS` (60) and `RECEIPT_GRACE_HOURS` (48). Section 5, add the `orderEvents` row (built). Replace the `shipments` row with these fields (still planned): `orderId`, `courier` (`pathao`, `steadfast`, `redx`), `trackingNumber`, `recipientPhone?` (Pathao only), `trackingLink?` (Steadfast only), `stage` (`picked_up`, `in_transit`, `out_for_delivery`, `delivered`), `stages[]` (`stage`, `at`), `shippedAt`, `autoReceiveAt?`, `problemReportedAt?`, `receivedAt?`, index `by_order`. This replaces the free-text `courier` in section 5. Section 7: add the actor rule and the delivery deadline rule above. Change the `shipped` to `received` row to "creator or auto: auto `RECEIPT_GRACE_HOURS` after the brand marks the parcel delivered, unless the creator reports it not received". Add "moves out of `disputed` arrive in 6.3". Section 9: add "Tracking is manual: official courier links plus brand-updated progress; no courier APIs".

**Files:** convex/schema.ts, convex/lib/config.ts, convex/orderMachine.ts, convex/orderMachine.test.ts, convex/orders.test.ts, docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** `orderEvents` (new), index `by_order`; reads `orders`, `briefs` (tech-stack.md section 5)
**Config:** adds `ACCEPT_WINDOW_HOURS` (48), `MIN_DELIVERY_DAYS` (3), `UPFRONT_PERCENT` (50), `MAX_FREE_REVISIONS` (2), `SHIPMENT_TEXT_MAX_CHARS` (60), `RECEIPT_GRACE_HOURS` (48)
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** a row in section 7 cannot be expressed with status, actor, order type, product type and revision count, or the `orders` table needs a new field

**Acceptance (convex-test in convex/orderMachine.test.ts, table-driven over the transition rows):**
- For every row, each listed actor succeeds and every other actor (`brand`, `creator`, `admin`, `system`) throws; an `orderEvents` row with `from`, `to` and `actor` is written only on success.
- `in_progress` to `delivered` throws for `post_on_page`; `in_progress` to `draft_submitted` throws for `deliver_to_brand`. `paid_in_escrow` to `in_progress` throws for a `keep` brief; to `awaiting_shipment` throws for a `none` brief.
- `revision_requested` is rejected when `revisionsUsed` equals `MAX_FREE_REVISIONS`. Any move out of `disputed` throws.
- `fields` passed to `transition` are saved with the new status.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.2 State machine module with tests for every transition and role — full transition table with actor, order-type and product-type checks, orderEvents log, table-driven tests`
**Out of scope:** ledger entries (4.3), any new mutation or UI, moves out of `disputed` (6.3), timers (4.7).
