## 11.9 Earnings and wallet

**Goal:** on the Earnings tab a creator sees held, released and withdrawable money and their withdrawals, sets their payout details, and asks for a withdrawal once they reach the minimum.

**Depends on:** 11.4

**Reads:** task-11.0.md (phase decisions); tech-stack.md section 7 (read only); convex/earnings.ts (`getMine`) and convex/wallet.ts (`getMine`, `setPayout`, `withdraw`) (read only); convex/lib/config.ts (`WITHDRAW_MIN_TAKA`); apps/web/components/creator/EarningsView.tsx (model for wording and sections; do not edit); brand.md section "Payments are simulated"

**Build:**
- `app/(creator)/earnings.tsx`:
  - Totals for held, released and withdrawable money, in taka with the brand's number format.
  - Per-order lines from `earnings.getMine`. Tapping one opens that order (11.7).
  - The wallet balance and history of withdrawals from `wallet.getMine`.
  - The "payments are simulated" note from brand.md, with the same wording.
- `app/(creator)/payout.tsx`: the payout details form, with the same fields and rules as the web. Zod schema in `lib/validation/payout.ts`, saved with `setPayout`.
- A Withdraw button, shown only when the balance is at least `WITHDRAW_MIN_TAKA` and payout details are saved. It asks to confirm the amount, then calls `withdraw`. Below the minimum it shows how much more is needed.

**Files:** apps/mobile/app/(creator)/earnings.tsx, apps/mobile/app/(creator)/payout.tsx, apps/mobile/lib/validation/payout.ts, apps/mobile/lib/money.ts, docs/v2/STATUS.md
**Data:** none (existing functions only) · **Config:** `WITHDRAW_MIN_TAKA`
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a creator with at least one released payment
**Stop and ask if:** the web payout form has a field that iOS cannot show the same way. Payout details hold an account number: the agent never types one during a check; the user does.

**Acceptance:**
- The totals match the website's earnings page for the same creator.
- Below `WITHDRAW_MIN_TAKA`, Withdraw is hidden and the missing amount shows. Above it, a withdrawal shows as requested in the app and on the website.
- Mobile checks from task-11.0.md pass.

**STATUS line:** `11.9 Earnings in the app — totals, per-order lines, wallet history, payout details and withdraw from the minimum`
**Out of scope:** real payouts, charts, exporting statements.
