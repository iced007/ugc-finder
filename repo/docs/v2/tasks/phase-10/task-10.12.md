## 10.12 Ranks and sorting by rank

**Goal:** every completed order raises the creator's count. Ranks start at 10 completed orders and double (`RANK_THRESHOLDS`). Higher ranks come first in the directory and in each campaign's applicant list.

**Depends on:** 10.0 (the applicant sort needs 10.5; skip that bullet and note it if 10.5 is not done)

**Reads:** task-10.0.md (phase decisions); tech-stack.md sections 4 (`RANK_THRESHOLDS`) and 5 (`creatorProfiles`); convex/schema.ts; convex/orderMachine.ts; convex/orderMachine.test.ts; convex/creators.ts; convex/campaignOrders.ts (`listApplicants`)

**Build:**
- `convex/schema.ts`: `creatorProfiles.completedOrders?`.
- `convex/lib/config.ts`: `RANK_THRESHOLDS`.
- `convex/lib/ranks.ts` (pure, no Convex imports so the client can use it): `rankFor(completed)` returns `{ rank, label, nextAt? }`:
  - under the first threshold: rank 0, "New", `nextAt` 10;
  - otherwise the highest threshold reached, "Rank N";
  - `nextAt` is the next threshold, or none at the top.
- `convex/orderMachine.ts`: in `transition`, when `to` is `completed` or `paid_out`, add 1 to the creator's `completedOrders` in the same mutation.
- `convex/creators.ts`:
  - `listPublic` sorts the matches by `completedOrders` (missing = 0), highest first, then newest profile first, before paging.
  - `publicFields` adds `completedOrders`.
  - New internal mutation `backfillCompletedOrders`: for each creator profile, count their `completed` and `paid_out` orders and set the field. Safe to run twice.
- `convex/campaignOrders.ts`: `listApplicants` sorts by `completedOrders`, highest first, then oldest application first.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/lib/ranks.ts, convex/orderMachine.ts, convex/orderMachine.test.ts, convex/creators.ts, convex/campaignOrders.ts, docs/v2/STATUS.md
**Data:** `creatorProfiles.completedOrders?` (new)
**Config:** adds `RANK_THRESHOLDS`
**Allowed new dependencies:** none
**Manual steps:** after deploying, the user runs `npx convex run creators:backfillCompletedOrders` once
**Stop and ask if:** sorting the directory seems to need an index (it sorts the scanned page in memory; see tech-stack.md section 10's `DIRECTORY_SCAN_LIMIT` note)

**Acceptance:**
- convex-test:
  - `rankFor`: 0 and 9 give "New" with `nextAt` 10; 10 gives "Rank 1" with `nextAt` 20; 39 gives "Rank 2"; 160 and 500 give "Rank 5" with no `nextAt`.
  - Completing a `post_on_page` order and paying out a `deliver_to_brand` order each add 1. A `removed_early` or `refunded` order adds nothing.
  - `listPublic` returns a creator with 12 completed orders before one with 3.
  - `backfillCompletedOrders` run twice gives the same counts.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.12 Ranks — completedOrders counter in the machine, rankFor from RANK_THRESHOLDS, directory and applicant sort, backfill`
**Out of scope:** badges in the UI (10.13), a new-creator boost (tech-stack.md section 10), rank effects of removals (none by decision).
