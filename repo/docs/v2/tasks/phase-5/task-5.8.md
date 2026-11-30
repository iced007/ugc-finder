## 5.8 Creator earnings page

**Goal:** a creator sees at `/creator/earnings` how much has been paid out to them and how much is still pending in escrow, in total and per order, from the simulated ledger.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 5 (`ledgerEntries`, `orders`) and 7 (Money rules); convex/lib/ledger.ts (`ledgerTotals`), convex/orderMachine.ts (`isOpenStatus`), convex/orders.ts (`listForCreator`, model for the null rules and brand name), convex/orders.test.ts (model for tests), app/creator/orders/page.tsx (model for the creator-only page), components/creator/IncomingOrderList.tsx (model for list cards), lib/orderStatus.ts (`STATUS_LABELS`), components/dashboard/DashboardShell.tsx, app/creator/page.tsx

**Build:**
- `convex/earnings.ts`: a `getMine` query. It returns `null` for a signed-out or non-creator caller. For each of the creator's orders (`by_creator`, newest first), it works out:
  - `payout` = `price - platformFee`;
  - `paid` = the order's `released` total from `ledgerTotals`;
  - `pending` = `payout - paid` while `isOpenStatus(status)` and `held > 0`, and 0 otherwise.

  It skips orders where `paid` and `pending` are both 0. It returns `{ paid, pending, orders }`, where `paid` and `pending` are totals and each order has `_id`, `title`, `businessName`, `status`, `payout`, `paid` and `pending`. No user IDs.
- `components/creator/EarningsView.tsx`:
  - Two cards: "Paid to you ৳<paid>" and "Pending ৳<pending>". Under "Pending": "Held in escrow. Released when the brand confirms, or automatically."
  - One row per order: title, brand, status label from `STATUS_LABELS` in `lib/orderStatus.ts`, paid and pending. Each row links to `/creator/orders/<id>`.
  - Empty state: "No earnings yet". A line saying payments are simulated in this version.
- `app/creator/earnings/page.tsx`: creator-only, with the same redirect as `app/creator/orders/page.tsx`.
- `components/dashboard/DashboardShell.tsx`: add "Earnings" (`/creator/earnings`) to the creator nav, after "Orders".
- `app/creator/page.tsx`: an "Earnings" stat card showing the paid total, linking to `/creator/earnings`.

**Files:** convex/earnings.ts, convex/earnings.test.ts, components/creator/EarningsView.tsx, app/creator/earnings/page.tsx, components/dashboard/DashboardShell.tsx, app/creator/page.tsx, docs/v2/STATUS.md
**Data:** reads `orders`, `briefs`, `brandProfiles`, `ledgerEntries`
**Config:** none (amounts come from the ledger and `platformFee`)
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a withdrawal or payout-method flow seems needed (payments are simulated), or the query needs a new index

**Acceptance:**
- convex-test (`convex/earnings.test.ts`), at price 999 for each order:
  - A `completed` order gives paid 799 and pending 0.
  - A `live_period` order gives paid 399 and pending 400.
  - An `in_progress` order gives paid 0 and pending 799.
  - A declined order is left out.
  - The totals are paid 1198 and pending 1199.
  - A brand caller and a signed-out caller get `null`.
- In the browser: "Earnings" is in the creator nav, the page shows the totals and rows, a row opens its order, and a brand opening `/creator/earnings` is redirected.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.8 Creator earnings page — earnings.getMine from ledger totals (paid and pending per order), /creator/earnings with totals and order rows, nav link and dashboard card`
**Out of scope:** withdrawals, payout methods or bKash/Nagad (Stage B), brand spending pages, admin ledger view (6.2), charts.
