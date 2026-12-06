## 5.11 Admin approves or rejects a removal report

**Goal:** only an admin can turn a removal report into a refund, or reject it so the order carries on.

**Reads:** task-5.1.md (phase decisions); task-5.10.md; convex/posts.ts, convex/posts.test.ts, convex/orderMachine.ts, convex/orderMachine.test.ts and convex/ledger.test.ts (`removed_early` rows), convex/lib/roles.ts, convex/lib/ledger.ts (`ledgerTotals`)

**Build:**
- `convex/orderMachine.ts`: `live_period` to `removed_early` is for `admin` only. Update the two existing tests that expect `brand`.
- `posts.approveRemoval({ orderId })`: `requireRole(ctx, ["admin"])`, order `live_period`, report `pending` (otherwise "There is no removal report waiting."). Sets `removalStatus: "approved"`, `removalReviewedAt` and the post `removed_early`, then `transition` to `removed_early` as `admin` with `autoApproveAt: undefined`. The machine refunds what is held.
- `posts.rejectRemoval({ orderId, reason })`: same checks; trimmed reason 1 to `ORDER_TEXT_MAX_CHARS`. Sets `removalStatus: "rejected"`, the reason and review time. If insights are in, sets `autoApproveAt` = now + `AUTO_APPROVE_DAYS` and schedules `autoComplete`.
- Both work after `liveUntil` too.
- `posts.listRemovalReports` query: `null` unless an admin. Pending reports, oldest first: `orderId`, brief `title`, `businessName`, creator `displayName`, `platform`, `postUrl`, `postedAt`, `liveUntil`, `removedAt`, `proofCount`, `insightsCount`, `removalCount`, `held`. No user IDs or keys.

**Files:** convex/posts.ts, convex/orderMachine.ts, convex/posts.test.ts, convex/orderMachine.test.ts, convex/ledger.test.ts, docs/v2/STATUS.md
**Data:** reads and writes `posts` through `by_removalStatus`; writes `orders`, `ledgerEntries`, `orderEvents` through `transition`
**Config:** `ORDER_TEXT_MAX_CHARS`, `AUTO_APPROVE_DAYS`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a partial refund seems needed (6.3)

**Acceptance (convex-test, price 999 after a confirmed post):**
- Approval writes a `refund` of 500; order and post are `removed_early`; the event is by `admin`.
- Brand and creator callers are rejected for approve and reject; the list returns `null` to them and has no key fields.
- Rejection keeps the order `live_period`, stores the reason, and with insights in completes it after `AUTO_APPROVE_DAYS`.
- Approving or rejecting twice is rejected.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.11 Admin removal decisions — admin-only approve (refund) and reject (reason, timer restarts), pending report list`

**Out of scope:** the admin screen (5.13), partial refunds, an audit log (6.4).
