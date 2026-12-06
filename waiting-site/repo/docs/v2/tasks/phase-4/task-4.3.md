## 4.3 Ledger table, fee calculation and split release

**Goal:** every money movement is a `ledgerEntries` row written by the state machine in the same mutation as the status change, and an order's entries never exceed its hold.

**Reads:** task-4.2.md (phase decisions), tech-stack.md sections 4, 5 (`ledgerEntries`, `orders`) and 7 (money rules, transitions); convex/orderMachine.ts, convex/orders.ts (`create`, fee calculation only), convex/lib/config.ts, convex/orderMachine.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `ledgerEntries` as in section 5. `type` is a `v.union` of `hold`, `release`, `fee`, `refund`; `amount` is whole taka. Index `by_order`.
- `convex/lib/orderRules.ts`: plain TypeScript, no Convex imports. `platformFeeFor(price)` = `Math.round(price * PLATFORM_FEE_PERCENT / 100)`. `splitPayout(price, platformFee)` returns `upfrontRelease` = `floor((price - platformFee) * UPFRONT_PERCENT / 100)`, `upfrontFee` = `floor(platformFee * UPFRONT_PERCENT / 100)`, and `finalRelease` / `finalFee` as the rest.
- `convex/lib/ledger.ts`: `ledgerTotals(ctx, orderId)` (takes a `QueryCtx`, so 4.8 can call it from a query) returns `held`, `released`, `fees`, `refunded` and `remaining` (`held - released - fees - refunded`). `addEntry(ctx, orderId, type, amount)` skips a zero amount and throws if the entry would make `remaining` negative or add a second `hold`.
- `convex/orderMachine.ts`: after the patch, apply the effect for the move: to `paid_in_escrow` a `hold` of `price`; to `declined`, `expired`, `cancelled` or `removed_early` a `refund` of `remaining` (nothing when it is 0); `posted` to `live_period` the upfront `release` and `fee`; `live_period` to `completed` the final `release` and `fee`; `approved` to `paid_out` a `release` of `price - platformFee` and a `fee` of `platformFee`.
- `convex/orders.ts`: `create` uses `platformFeeFor` instead of its inline formula. No other change.
- `docs/v2/tech-stack.md`: section 5, `ledgerEntries` row built; section 7, the fee split formula above.

**Files:** convex/schema.ts, convex/lib/orderRules.ts, convex/lib/ledger.ts, convex/orderMachine.ts, convex/orders.ts, convex/ledger.test.ts, docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** `ledgerEntries` (new), index `by_order` (tech-stack.md section 5)
**Config:** `PLATFORM_FEE_PERCENT`, `UPFRONT_PERCENT`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** a transition needs an amount the money rules in section 7 do not define, or a ledger query or mutation for the client seems needed

**Acceptance (convex-test in convex/ledger.test.ts):**
- `post_on_page` at ৳1000 (fee 200): `paid_in_escrow` holds 1000; `live_period` releases 400 and fees 100; `completed` releases 400 and fees 100; `remaining` ends at 0.
- At ৳999 (fee 200): upfront 399 + 100, final 400 + 100; the four add up to 999.
- `deliver_to_brand` at ৳1000: `paid_out` releases 800 and fees 200.
- `declined` after payment refunds 1000; `removed_early` after the upfront release refunds 500; `cancelled` from `awaiting_payment` writes no entry.
- `addEntry` rejects a second `hold` and any entry larger than `remaining`. The 4.2 and 3.2a tests still pass.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `4.3 Ledger table, fee calculation and split release — ledgerEntries, orderRules fee and split helpers, ledger effects inside transition with a no-overdraw check`
**Out of scope:** checkout mutation (4.4), partial refunds and dispute payouts (6.3), ledger UI (4.8, 6.2), real payment code.
