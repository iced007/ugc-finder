## 10.6 Campaign money rules in the state machine

**Goal:** the state machine knows campaign orders: the system moves for posting, completion and removal, no upfront or final split, and `payCampaign`, which pays what has been earned so far and can safely run again.

**Depends on:** 10.5

**Reads:** task-10.0.md (phase decisions); tech-stack.md section 7 (Transitions, Money rules, "Campaign orders" with both worked examples); convex/orderMachine.ts; convex/orderMachine.test.ts; convex/lib/orderRules.ts; convex/lib/ledger.ts; convex/posts.test.ts (`setup`, model for tests)

**Build:**
- `convex/lib/orderRules.ts` (pure):
  - `campaignEarned(payModel, terms, { postedAt, liveUntil, lastSeenAt, views })` returns the whole-taka gross by the section 7 formulas. `daysLive` uses whole days and is capped at `payDays`.
  - `campaignTranche(gross, price, platformFee)` returns `{ release, fee }`, with `fee = round(gross * platformFee / price)`.
- `convex/orderMachine.ts`:
  - Rows gain an optional `campaign: boolean`. `true` means campaign orders only; `false` means direct-hire only; no flag means both.
  - The existing brand/auto `posted` → `live_period` and `live_period` → `completed` rows, and the admin `live_period` → `removed_early` row, get `campaign: false`.
  - Add the three `system` rows from section 7 with `campaign: true`.
  - `applyLedgerEffect`: for campaign orders, skip the upfront and final splits. `completed` refunds what is still held (add it to the refund case for campaign orders only).
  - `payCampaign(ctx, orderId)`:
    - Needs a `live_period` campaign order and its `api` post. Reads `postedAt`, `liveUntil`, `lastSeenAt` and `views` from the post.
    - Already paid = `released + fee` from `ledgerTotals`.
    - Writes `release` and `fee` from `campaignTranche(earned - alreadyPaid, …)` when that is above 0.
    - Writes no `orderEvents` row. Returns `{ earned, paid }`.
- Update the doc comment on `transition` to mention campaign rows.

**Files:** convex/schema.ts, convex/lib/orderRules.ts, convex/orderMachine.ts, convex/orderMachine.test.ts, convex/campaignPay.test.ts, docs/v2/STATUS.md
**Data:** `posts` gains the Phase 10 fields from tech-stack.md section 5 except `connectionId` (added in 10.7, because it needs Phase 9's table), plus index `by_nextCheckAt`. Writes `ledgerEntries` only. Tests insert `api` posts directly.
**Config:** none new (`PLATFORM_FEE_PERCENT` through `platformFeeFor`)
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a campaign move seems to need a status not in section 7; `payCampaign` would need to write outside the ledger

**Acceptance:**
- convex-test (`convex/campaignPay.test.ts`):
  - **Fixed + bonus example:** price 10,000. Day 9 with 50,000 views pays 7,500 gross (release 6,000, fee 1,500). A second call on the same day writes nothing. Last seen on day 11, `removed_early` by `system` leaves release 6,800, fee 1,700 and refund 1,500.
  - **Pay per view example:** 60,000 views pays 3,000 gross. `completed` by `system` refunds 2,000.
  - Views of 100,000 pay exactly 5,000.
- `convex/orderMachine.test.ts`:
  - A brand cannot confirm a campaign order's post or complete it.
  - `system` cannot move a direct-hire order with the campaign rows.
  - Every existing row still passes.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.6 Campaign money rules — campaign rows in the machine, no split for campaign orders, campaignEarned/campaignTranche and idempotent payCampaign`
**Out of scope:** calling Meta (10.8), linking the post (10.7), UI.
