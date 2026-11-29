## 3.2a Order backend and state machine start

**Goal:** a brand can create an order for one of its briefs with an approved creator; the order moves from `draft` to `awaiting_payment` through the state machine module.

**Reads:** tech-stack.md sections 4, 5 (`orders`) and 7 (statuses, the `draft` to `awaiting_payment` row, money rules); convex/briefs.ts, convex/creators.ts (`getPublic`, for the approved-creator check), convex/lib/roles.ts, convex/lib/config.ts, convex/briefs.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `orders` table and the `by_brand`, `by_creator`, `by_status` indexes as in section 5, plus `by_brief` on `briefId`. `orderType` is a `v.union` of `post_on_page`, `deliver_to_brand`, `both`; `status` is a `v.union` of every status in section 7, so 4.2 needs no schema change. `brandId` and `creatorId` are `v.id("users")`.
- `convex/orderMachine.ts`: a transition table with only `draft` to `awaiting_payment` (role `brand`). `transition(ctx, orderId, to, role)` loads the order, checks the current status and role against the table, and patches the status; any other move throws "This order can't move from <from> to <to>." Export `isOpenStatus(status)`: false for `cancelled`, `declined`, `expired`, `refunded`, `completed`, `paid_out`, `removed_early`. A doc comment says task 4.2 adds the other transitions.
- `convex/orders.ts`: `create({ briefId, profileId, orderType })` with `requireRole(ctx, ["brand"])`. The brief must be the caller's; `profileId` must be an approved creator profile (resolve `creatorId` from it on the server, never from the client). Reject if the same brief already has an open order with that creator ("You already sent this brief to this creator."). Insert with `status: "draft"`, `price` = the creator's `pricePerVideo`, `platformFee` = `Math.round(price * PLATFORM_FEE_PERCENT / 100)`, `revisionsUsed: 0`, then call `transition` to `awaiting_payment` in the same mutation. Return the order ID.
- `convex/orders.ts`: `listForBrief({ briefId })` query: `null` for a signed-out caller, a non-brand or another brand's brief; else the brief's orders with `orderType`, `price`, `platformFee`, `status` and the creator's `displayName`.
- `docs/v2/tech-stack.md`: section 4, rename `platformFeePercent` to `PLATFORM_FEE_PERCENT` and mark it used from Phase 3. Section 5, `orders` row built with `by_brief`. Section 7, note that `orderMachine.ts` is started (3.2a) and change "fixed at checkout" to "fixed when the order is created". This replaces the checkout timing in section 7.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/orderMachine.ts, convex/orders.ts, convex/orders.test.ts, docs/v2/tech-stack.md
**Data:** `orders` (new), indexes `by_brand`, `by_creator`, `by_status`, `by_brief` (tech-stack.md section 5)
**Config:** adds `PLATFORM_FEE_PERCENT` (20)
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** the order needs a field not in section 5 (other than the `by_brief` index), or any transition besides `draft` to `awaiting_payment` seems needed

**Acceptance (convex-test in convex/orders.test.ts):**
- A brand's order for an approved creator at ৳1000 ends in `awaiting_payment` with `price` 1000 and `platformFee` 200; `listForBrief` returns it with the creator's name.
- A creator caller, an unapproved creator, another brand's brief and a second order for the same brief and creator are each rejected.
- `transition` from `awaiting_payment` to `paid_in_escrow` throws; a creator calling `transition` from `draft` throws.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** none. 3.2b ticks 3.2. Do not change `docs/v2/STATUS.md` in this task.
**Out of scope:** cancelling, checkout, ledger, accept or decline, timers (Phase 4), any UI (3.2b).
