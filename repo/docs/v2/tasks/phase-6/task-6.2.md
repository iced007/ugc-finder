## 6.2 Ledger view and totals

**Goal:** an admin sees the platform's money at a glance (paid in, fees earned, released to creators, refunded to brands, held in escrow now) for the last 7 days, 30 days or all time, and pages through every ledger entry by type.

**Reads:** task-6.1.md (phase decisions); tech-stack.md sections 4, 5 (`ledgerEntries`) and 7 (Money rules); convex/admin.ts, convex/admin.test.ts, convex/schema.ts, convex/lib/config.ts, convex/lib/ledger.ts, components/admin/AdminDashboard.tsx, components/admin/OrderList.tsx (model for the paginated list; copy, do not edit)

**Build:**
- `convex/schema.ts`: add index `by_type` on `ledgerEntries`.
- `convex/lib/config.ts`: add `LEDGER_RANGE_DAYS` (`[7, 30]`).
- `convex/admin.ts`:
  - `ledgerSummary({ days?: v.number() })`: `null` unless an admin. `days` must be one of `LEDGER_RANGE_DAYS` (otherwise throw "Unknown range."); missing means all time. Over the entries with `createdAt` in the range: `paidIn` (sum of `hold`), `fees`, `released`, `refunded`, and `orders` (count of distinct orders with a `hold`). `heldNow` is always all time: holds minus releases, fees and refunds.
  - `listLedger({ type?, paginationOpts })`: `type` a `v.union` of the four entry types; through `by_type` when set, else all entries; newest first. Each row: `_id`, `type`, `amount`, `createdAt`, `orderId`, brief `title`, order `status`.
- `components/admin/LedgerView.tsx`:
  - Range buttons "7 days", "30 days", "All time" (default) with `aria-pressed`. Stat tiles: "Paid in", "Fees earned", "Released to creators", "Refunded to brands", "Held in escrow now" (all time, says so), and the order count.
  - Below, "Entries": type buttons (All, Held, Released, Fee, Refund), rows "<date> · <type label> · ৳<amount> · <title> · <status label>", loading, "No entries" empty state, "Load more".
- `AdminDashboard`: a section "Money" (menu "Money") with the item "Ledger".

**Files:** convex/schema.ts, convex/lib/config.ts, convex/admin.ts, convex/admin.test.ts, components/admin/LedgerView.tsx, components/admin/AdminDashboard.tsx, docs/v2/STATUS.md
**Data:** reads `ledgerEntries` (`by_type`, new; full scan for the summary), `orders`, `briefs`. Writes nothing.
**Config:** adds `LEDGER_RANGE_DAYS`; uses `ADMIN_PAGE_SIZE`
**Allowed new dependencies:** none (no chart library; tiles are plain numbers)
**Manual steps:** keep `npx convex dev` running to push the index; the user signs in with an admin account for the browser check
**Stop and ask if:** the summary seems to need a running totals table (tech-stack.md section 10), or a chart seems needed

**Acceptance:**
- convex-test (`convex/admin.test.ts`), with ledger entries written through `addEntry` or `transition`:
  - `ledgerSummary` returns `null` and `listLedger` an empty finished page to a brand, a creator and a signed-out caller.
  - One ৳999 order paid and confirmed as posted (hold 999, release 399, fee 100) and one ৳999 order declined (hold 999, refund 999): all time gives paid in 1998, released 399, fees 100, refunded 999, held now 500, orders 2.
  - An entry with `createdAt` 10 days ago counts for all time and not for `days: 7`; `heldNow` is the same for both.
  - `days: 5` is rejected. `listLedger({ type: "fee" })` returns only fee entries, newest first.
- In the browser: the tiles change with the range buttons, and "Paid in" minus released, fees and refunded equals "Held in escrow now" for "All time".
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `6.2 Ledger view and totals — admin ledger summary by 7/30 days or all time with held-now balance, paginated entries by type, ledgerEntries by_type index`

**Out of scope:** charts, CSV export, per-creator or per-brand totals, a running totals table, editing ledger entries.
