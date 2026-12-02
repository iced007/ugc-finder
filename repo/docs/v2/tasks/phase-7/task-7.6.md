# 7.6 Trust tiers and deposit for `return_required` items

Decisions: task-7.1.md. 7.6a needs 7.5a; 7.6b needs 7.8b. Deposits are simulated and kept in their own table, so the order hold and ledger never change.

## 7.6a Item-value caps by trust tier

**Goal:** a brand cannot send an expensive item to a creator who has finished too few orders.

**Reads:** task-7.1.md decisions; tech-stack.md sections 4 (`TRUST_TIERS`) and 9; convex/lib/config.ts, convex/orders.ts (`create`), convex/orders.test.ts, convex/creators.ts (`getPublic`), components/brand/HireForm.tsx, app/brand/hire/[profileId]/page.tsx

**Build:**
- `convex/lib/config.ts`: add `TRUST_TIERS`. `convex/lib/trustTiers.ts`: `maxItemValueFor(finished)`, plain TypeScript.
- `convex/orders.ts` `create`: for `keep` and `return_required` briefs, throw "This creator can receive items worth up to ৳X for now." if `declaredValue` is above the cap for `trackRecord.finished` (missing = 0).
- `creators.getPublic`: returns `maxItemValue`.
- The hire page passes each brief's `productType` and `declaredValue`. `HireForm` shows the same message and disables "Send order" while a brief over the cap is chosen.

**Files:** convex/lib/config.ts, convex/lib/trustTiers.ts, convex/orders.ts, convex/orders.test.ts, convex/creators.ts, components/brand/HireForm.tsx, app/brand/hire/[profileId]/page.tsx, docs/v2/STATUS.md
**Data:** reads `creatorProfiles.trackRecord`
**Config:** adds `TRUST_TIERS`
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand with a `keep` brief above ৳2,000
**Stop and ask if:** orders already sent seem to need the check

**Acceptance:**
- convex-test: with 0 finished, ৳2,000 is accepted and ৳2,001 rejected; with 3, ৳10,000 is accepted; with 10, ৳50,000. Product types `none` and `reimbursed` are never capped.
- In the browser: choosing a brief over the cap shows the message and disables the button; another brief enables it.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.6a Item-value caps by trust tier — TRUST_TIERS by finished orders, enforced in orders.create and shown on the hire page`

**Out of scope:** caps for campaigns (Phase 10), admin overrides, hiding creators.

## 7.6b Deposit backend

**Goal:** accepting a `return_required` order places a simulated deposit that is settled when the order ends.

**Reads:** task-7.1.md decisions; tech-stack.md sections 4, 5 (`deposits`), 7 (Deposits) and 9; convex/schema.ts, convex/lib/config.ts, convex/orders.ts (`accept`), convex/orderMachine.ts, convex/lib/roles.ts, convex/disputes.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `deposits`. `convex/lib/config.ts`: add `DEPOSIT_PERCENT`.
- `convex/lib/deposits.ts`: `depositFor(declaredValue)`, `placeDeposit` (one per order, skips 0) and `settleDeposit(ctx, order, to)`, following section 7.
- `convex/orders.ts` `accept`: places the deposit when the brief is `return_required`, in the same mutation.
- `convex/orderMachine.ts`: `transition` calls `settleDeposit` when the new status is closed.
- `convex/deposits.ts`:
  - `getForOrder({ orderId: v.string() })`: for the order's brand or creator, `{ amount, status, reportedAt, adminNote }`; before acceptance of a `return_required` order, `{ amount, status: "not_placed" }`. `null` for anyone else.
  - `confirmReturned` (own brand, `return_due`, to `released`, clears any report); `reportNotReturned` (own brand, `return_due`, once).
  - `listReported` (`null` unless admin) and `decide({ depositId, outcome: released | forfeited, note })` (admin; `return_due` with a report; trimmed note required, up to `ORDER_TEXT_MAX_CHARS`).

**Files:** convex/schema.ts, convex/lib/config.ts, convex/lib/deposits.ts, convex/orders.ts, convex/orderMachine.ts, convex/deposits.ts, convex/deposits.test.ts, docs/v2/STATUS.md
**Data:** `deposits` (new). Never touches `ledgerEntries`.
**Config:** adds `DEPOSIT_PERCENT`; uses `ORDER_TEXT_MAX_CHARS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** the deposit seems to need a ledger entry or a new order status

**Acceptance:**
- convex-test (`pay` and `accept` take `TERMS_VERSION`): accepting a ৳10,000 `return_required` order places ৳2,000, and a `keep` order places none. Declining places none.
- Cancelling before shipping releases it, and so does completion. A missed deadline makes it `return_due`.
- `confirmReturned` releases it. After a report, an admin can forfeit it with a note. An empty note, a second decision, another brand and the creator are rejected.
- Ledger totals of the order are the same with and without a deposit.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.6b Deposit backend — simulated deposit on accepting return_required orders, settled on close, return confirmation and admin decision`

**Out of scope:** screens (7.6c), return shipping details, paying a forfeited deposit to the brand, reminders.

## 7.6c Deposit UI

**Goal:** creators, brands and admins see a deposit and act on it.

**Reads:** task-7.1.md decisions; brand.md (Voice, Payments are simulated); convex/deposits.ts, components/admin/RemovalReportList.tsx (model; copy, do not edit), and the files below

**Build:**
- `components/orders/DepositPanel.tsx` (`orderId`, `viewer`): the amount and a line per status. Brand at `return_due`: "Item returned" and "Not returned", each with a confirm. Shows the admin's note. Renders nothing without a deposit.
- `CreatorOrderView`: the panel; at `paid_in_escrow` it also says accepting places a ৳X test deposit and when it comes back, above "Accept". `BrandOrderView`: the panel.
- `components/admin/DepositList.tsx`: reported deposits with brief, names and amount; "Release to creator" and "Keep deposit", each with a required note and a confirm.
- `AdminDashboard`: "Deposits" under Order Management, with an `ICON_PATHS` entry.

**Files:** components/orders/DepositPanel.tsx, components/creator/CreatorOrderView.tsx, components/brand/BrandOrderView.tsx, components/admin/DepositList.tsx, components/admin/AdminDashboard.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand, a creator and an admin, with a `return_required` order
**Stop and ask if:** `listReported` lacks a field the list needs

**Acceptance:**
- The creator sees the amount before accepting, and "Test deposit on hold" afterwards.
- At `return_due`, the brand reports, the admin decides, and both order pages show the outcome without a reload.
- Every amount sits with `SIMULATED_PAYMENT_NOTE`; no text says "escrow".
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.6c Deposit UI — deposit panel on both order pages, accept notice, admin deposit decisions`

**Out of scope:** return tracking, deposit totals in the admin ledger.
