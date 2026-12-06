## 5.10 Removal reports wait for an admin

**Goal:** a brand's removal report moves no money. It is saved as waiting for an admin, and the order cannot complete until it is decided.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 5 (`posts`), 7 (`live_period` rows) and 10 (`removed_early` question); convex/posts.ts, convex/posts.test.ts, convex/orderTimers.ts (`autoComplete`), convex/schema.ts (`posts`)

**Build:** This replaces the immediate refund in task 5.5.
- `convex/schema.ts`: `posts` gets `removalStatus?` (`v.union` of `pending`, `approved`, `rejected`), `removalRejectReason?`, `removalReviewedAt?`, and index `by_removalStatus`.
- `posts.saveRemoval`: same checks, then stores `removalKeys`, `removedAt` (now the time reported) and `removalStatus: "pending"`, clears the reason and review time, and clears `orders.autoApproveAt`. No `transition`; the post stays `live` and the order `live_period`.
- A second report is rejected while one is pending ("A removal report is already waiting for an admin."), for the upload too. After a rejection the brand may report again before `liveUntil`; only the latest report is kept.
- While pending: `complete` throws "A removal report is waiting for an admin.", `autoComplete` does nothing, and `saveInsights` stores the insights without setting or scheduling a timer.
- `getForOrder` adds `removalStatus` and `removalRejectReason`.
- tech-stack.md: section 5 the new fields and index; section 7 `live_period` to `removed_early` is "admin, approving the brand's report" (built in 5.11); section 10 delete the `removed_early` question.

**Files:** convex/schema.ts, convex/posts.ts, convex/orderTimers.ts, convex/posts.test.ts, docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** `posts` (three new fields, index `by_removalStatus`), `orders.autoApproveAt`
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** posts already `removed_early` seem to need migrating

**Acceptance (convex-test):**
- A report leaves the order `live_period` with no `refund` entry, the post `live` and `removalStatus` `pending`.
- A second report, and `complete` with insights in, are rejected while pending; `autoComplete` changes nothing.
- Insights sent while pending are stored and `autoApproveAt` stays unset.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.10 Removal reports wait for an admin — report saved as pending with no refund, completion blocked while pending`

**Out of scope:** admin decisions (5.11), screens (5.12, 5.13), creator replies or disputes (6.3).
