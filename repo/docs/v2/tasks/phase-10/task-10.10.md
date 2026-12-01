## 10.10 Creator wallet and withdrawals

**Goal:** everything released to a creator, from direct-hire and campaign orders, collects in a wallet that updates as money is released. The creator can withdraw the whole balance (simulated) once it reaches `WITHDRAW_MIN_TAKA`.

**Depends on:** 10.0

**Reads:** task-10.0.md (phase decisions); tech-stack.md sections 4, 5 (`withdrawals`) and 7 ("Wallet"); convex/schema.ts; convex/lib/config.ts; convex/earnings.ts; convex/earnings.test.ts; convex/lib/ledger.ts (`ledgerTotals`); components/creator/EarningsView.tsx

**Build:**
- `convex/schema.ts`: `withdrawals` with `by_creator`.
- `convex/lib/config.ts`: `WITHDRAW_MIN_TAKA`.
- `convex/wallet.ts`:
  - `getMine()`: creator only, `null` otherwise. Returns:
    - `balance` = the sum of `released` over the creator's orders (`by_creator`, then `ledgerTotals`) minus the sum of their withdrawals;
    - `canWithdraw` (balance ≥ `WITHDRAW_MIN_TAKA`);
    - `toGo`;
    - the last 20 withdrawals.
  - `withdraw()`: `requireRole` creator. Recomputes the balance in the mutation and rejects "You can withdraw from ৳1,000" (from config) when it is under the minimum. Inserts `{ amount: balance, status: "paid" }`.
- `convex/earnings.ts`: for orders with `payModel`, `pending` is "up to" the most still to earn: `price - platformFee - released`, or 0 when closed. Add `isCampaign` to each row.
- `EarningsView`:
  - A wallet card at the top: "Wallet ৳<balance>".
  - A Withdraw button with a confirm ("Send ৳<balance> to you? This is a test payout; no real money moves."). When disabled, it says "You can withdraw from ৳1,000. ৳<toGo> to go."
  - Withdrawal history.
  - Campaign rows say "up to ৳N".

**Files:** convex/schema.ts, convex/lib/config.ts, convex/wallet.ts, convex/wallet.test.ts, convex/earnings.ts, components/creator/EarningsView.tsx, docs/v2/STATUS.md
**Data:** `withdrawals` (new); reads `orders`, `ledgerEntries`
**Config:** adds `WITHDRAW_MIN_TAKA`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running; the user signs in as a creator with released earnings for the browser check
**Stop and ask if:** the balance seems to need its own stored total (it is computed on read for now; see tech-stack.md section 10's ledger note)

**Acceptance:**
- convex-test (`convex/wallet.test.ts`):
  - Releases of 400 and 350 give `canWithdraw` false and `toGo` 250, and `withdraw` is rejected.
  - A third release of 300 makes the balance 1,050. `withdraw` inserts 1,050 and leaves the balance at 0.
  - A brand gets `null`, and its `withdraw` is rejected.
  - Fees and refunds never count toward the balance.
- In the browser: the wallet card shows the balance and "to go" text, and Withdraw empties it after the confirm.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.10 Creator wallet — withdrawals table, wallet.getMine/withdraw with WITHDRAW_MIN_TAKA, wallet card and history on the earnings page`
**Out of scope:** real payouts (Stage B), partial withdrawals, admin payout queue, bKash details.
