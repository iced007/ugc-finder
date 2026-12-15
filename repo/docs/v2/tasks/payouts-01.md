# Payouts: getting money to creators

Goal of the phase: a creator's withdrawal becomes a request that an admin pays by hand from JORA's own bKash, Nagad or Rocket account, then marks paid with the transaction ID. The creator sees each request move from requested to paid or rejected. The app itself still moves no money.

**Status: draft, 2026-12-09. Needs the owner's approval before W.0 starts.**

Decisions behind this phase (read once; each spec repeats what it needs):

- **Where the money is.** SSLCommerz settles brand payments (less its fee) into JORA's merchant bank account. SSLCommerz has no API to send money out. Payouts are paid from JORA's own business wallet or bank, funded from that settlement.
- **Manual first.** An admin sends each payout in the bKash, Nagad or Rocket business app or portal, then records it here. No payout API, no keys, no new dependency. This is how the 10.10 wallet becomes real, and it keeps a person approving every taka that leaves.
- **Automated later (not in this phase).** bKash lists B2C payout for merchants (`developer.bka.sh`); aggregators such as PayStation also offer bKash disbursement. Each needs a merchant agreement with payout permission, and a legal check (tech-stack section 8). A later phase can swap "admin marks paid" for "API sends, then marks paid" without changing the creator's side.
- **Legal timing.** The Digital Commerce Operation Guidelines 2021 (as reported) ask marketplaces to pay sellers within about 10 days unless agreed otherwise. `PAYOUT_DUE_DAYS` = 7 gives margin; the admin list sorts oldest first and flags requests past it. Confirm the current rule with a lawyer before real money.
- **Balance.** Wallet balance = `release` entries on the creator's orders minus withdrawals that are `requested` or `paid`. A `rejected` withdrawal returns its amount to the balance. One open (`requested`) withdrawal per creator at a time.
- **Data.** `withdrawals.status` becomes `requested`, `paid` or `rejected` (existing rows are `paid` and stay so). New optional fields: `paidAt`, `paidBy` (admin user), `reference` (the bKash/Nagad/Rocket transaction ID, 4 to 40 letters and digits), `rejectedAt`, `rejectNote` (up to `PAYOUT_NOTE_MAX` characters). Index `by_status`.
- **Privacy.** The full payout number is shown only to admins in the payout list. The creator's wallet keeps showing it masked. The transaction ID is shown to the creator on paid rows.
- **Notifications.** New kind `payout` with `outcome` `paid` or `rejected`, sent to the creator. Admins see the queue count on the dashboard; no admin notification.
- **Order.** W.0 to W.3, one per session, in order. W.4 (added 2026-12-16) after W.3.

---

## W.0 Docs for manual payouts

**Goal:** the docs describe withdrawals as requests that an admin pays by hand.

**Reads:** this file's decisions; tech-stack.md sections 4, 5 (`withdrawals`, `notifications`), 7 ("Wallet") and 8.

**Build:**
- tech-stack.md section 4: `PAYOUT_DUE_DAYS` 7 and `PAYOUT_NOTE_MAX` 300, planned W.1.
- Section 5: the `withdrawals` fields, statuses and `by_status` index above; `notifications.kind` adds `payout`.
- Section 7 "Wallet": balance counts `requested` and `paid`; one open request; admin marks paid with a reference or rejects with a note.
- Section 8: Stage A payouts are sent by hand by an admin and recorded in the app; automated payout APIs wait for Stage B.

**Files:** docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** none (docs only) · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** section 5's `withdrawals` row disagrees with convex/schema.ts.

**Acceptance:**
- tech-stack.md sections 4, 5, 7 and 8 show the changes above and nothing else changed.

**STATUS line:** `W.0 Docs for manual payouts — withdrawals as admin-paid requests, PAYOUT_DUE_DAYS, payout notification`
**Out of scope:** code.

---

## W.1 Payout requests backend

**Goal:** a withdrawal creates a request, and an admin can mark it paid or reject it.

**Reads:** this file's decisions; tech-stack.md sections 4 and 5 (`withdrawals`, `notifications`); convex/wallet.ts; convex/lib/notify.ts; convex/lib/roles.ts; convex/wallet.test.ts as the test pattern.

**Build:**
- convex/lib/config.ts: `PAYOUT_DUE_DAYS = 7`, `PAYOUT_NOTE_MAX = 300`.
- convex/schema.ts: `withdrawals` status union and new fields, index `by_status`; `notifications.kind` adds `payout`.
- convex/wallet.ts: `withdraw` inserts `requested` and refuses when the creator already has one open; balance subtracts `requested` and `paid` only. `getMine` returns each row's `status`, `reference` (paid only) and `rejectNote` (rejected only).
- convex/payouts.ts (new): `listRequested` (admin; `null` otherwise) oldest first with creator name, method, full number, amount, `createdAt` and `overdue` (older than `PAYOUT_DUE_DAYS`); `markPaid({ withdrawalId, reference })` and `reject({ withdrawalId, note })`, both `requireRole` admin, only from `requested`, each notifying the creator.
- convex/payouts.test.ts: request then paid; request then rejected returns the balance; second open request refused; non-admin refused; `markPaid` on a paid row refused; bad reference refused.

**Files:** convex/lib/config.ts, convex/schema.ts, convex/wallet.ts, convex/payouts.ts, convex/payouts.test.ts, convex/wallet.test.ts, docs/v2/STATUS.md
**Data:** `withdrawals`, `notifications` · **Config:** `PAYOUT_DUE_DAYS`, `PAYOUT_NOTE_MAX`, `WITHDRAW_MIN_TAKA` (existing)
**Allowed new dependencies:** none · **Manual steps:** keep `npx convex dev` running
**Stop and ask if:** existing `withdrawals` rows lack `status` or need a migration.

**Acceptance:**
- The new and existing tests pass with `npm test`; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `W.1 Payout requests backend — requested/paid/rejected withdrawals, admin markPaid and reject, payout notifications, tests`
**Out of scope:** UI; payout APIs; bulk files.

---

## W.2 Admin payout queue

**Goal:** an admin sees every open withdrawal and records each payout.

**Reads:** this file's decisions; docs/v2/brand.md; components/admin/AdminDashboard.tsx; convex/payouts.ts. Use the 6.2 ledger view inside AdminDashboard.tsx as the layout model.

**Build:**
- components/admin/PayoutQueue.tsx (new): list from `listRequested`: creator, amount, method and full number (with a copy button), requested date, an "Overdue" badge. "Mark paid" opens a field for the transaction ID; "Reject" opens a note field. Loading, empty ("No payouts waiting") and error states.
- components/admin/AdminDashboard.tsx: a "Payouts" item in the money group next to Ledger, with the open count.

**Files:** components/admin/PayoutQueue.tsx, components/admin/AdminDashboard.tsx, docs/v2/STATUS.md
**Data:** `withdrawals` (through W.1 functions) · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the dashboard needs a new route instead of a view.

**Acceptance (owner, signed in as an admin, with a seeded creator's request on dev):**
- The request shows with the full number; "Mark paid" with a transaction ID removes it from the list.
- "Reject" with a note removes it and the creator's balance comes back.
- Usable at 360px with no horizontal scroll; buttons at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `W.2 Admin payout queue — open withdrawals with full number, mark paid with reference, reject with note`
**Out of scope:** paid history view for admins (the ledger and activity log cover it), bulk export.

---

## W.3 Creator payout status

**Goal:** the creator sees where each withdrawal stands.

**Reads:** this file's decisions; components/creator/EarningsView.tsx; lib/notificationText.ts; convex/wallet.ts (`getMine`).

**Build:**
- components/creator/EarningsView.tsx: after withdrawing, "Requested. We send it to your <method> within PAYOUT_DUE_DAYS days." (the number from config through `getMine`). History rows show Requested, Paid (with the transaction ID) or Rejected (with the note). The withdraw button is disabled with "You have a payout on the way" while one is open.
- lib/notificationText.ts: text for `payout` paid ("Your ৳X payout was sent. Transaction ID …") and rejected ("Your ৳X payout was not sent: <note>. The amount is back in your wallet.").

**Files:** components/creator/EarningsView.tsx, lib/notificationText.ts, convex/wallet.ts (only to return `PAYOUT_DUE_DAYS` from `getMine`), docs/v2/STATUS.md
**Data:** none new · **Config:** `PAYOUT_DUE_DAYS` · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the bell panel needs changes outside lib/notificationText.ts.

**Acceptance (owner, signed in as a creator with a balance on dev):**
- Withdrawing shows Requested and disables the button; after the admin marks it paid, the row shows Paid with the transaction ID and the bell shows the payout notification.
- Usable at 360px with no horizontal scroll. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `W.3 Creator payout status — requested, paid and rejected rows, payout notifications`
**Out of scope:** changing the payout number from this page (BP.6 covers it).

---

## W.4 A payout is recorded once

**Goal:** a retry, double click or repeated "mark paid" never records a withdrawal as paid twice, and one transaction ID never covers two withdrawals.

**Reads:** this file's decisions; tech-stack.md sections 5 (`withdrawals`) and 7 ("Wallet"); convex/payouts.ts; convex/payouts.test.ts.

**Build:**
- The transaction ID (`reference`) is the payout's idempotency key. `markPaid` trims and upper-cases it before checking and storing.
- `markPaid` on a row already `paid` with the same reference returns without a change: no second patch, no second notification, `paidAt` and `paidBy` kept. A different reference, or a `rejected` row, is still refused as before.
- `markPaid` refuses a reference already stored on another withdrawal: "This transaction ID is already recorded on another payout." (index `by_reference`).
- Payouts write no `ledgerEntries` (the ledger is per order and written only by the machine); the tests check the ledger is unchanged by repeated calls.
- tech-stack.md section 5: `withdrawals` index `by_reference`, reference stored upper-case; section 7 "Wallet": one sentence on the idempotent mark paid.

**Files:** convex/schema.ts, convex/payouts.ts, convex/payouts.test.ts, docs/v2/tech-stack.md, docs/v2/tasks/payouts-01.md, docs/v2/STATUS.md
**Data:** `withdrawals` index `by_reference` (no new field) · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** keep `npx convex dev` running to push the index
**Stop and ask if:** existing dev rows share a reference, or the admin UI needs a change.

**Acceptance:**
- Tests: a repeated `markPaid` with the same reference (any case, any spaces) succeeds, leaves one paid row, one notification and the first `paidAt`; the same reference on a second withdrawal is refused and that row stays `requested`; ledger entries are unchanged. Existing payout tests still pass.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `W.4 A payout is recorded once — transaction ID as idempotency key, repeat mark paid is a no-op, one reference per withdrawal`
**Out of scope:** an idempotency key on the creator's `withdraw` (the one-open-request rule already blocks a double request); reject retries; payout APIs.
