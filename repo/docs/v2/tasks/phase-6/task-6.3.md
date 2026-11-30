## 6.3 Dispute handling: freeze, then refund, partial refund, revision or release

**Goal:** an admin reviews each open dispute (reason, brief, latest video, held amount) and ends it with a refund, a partial refund, another revision or a release, all through the state machine and the ledger.

**Reads:** task-6.1.md (phase decisions); tech-stack.md sections 5 (`disputes`, `revisions`), 6 (order videos), 7 (Disputes, the `disputed` rows, Money rules) and 9 (refund rules); convex/orderMachine.ts, convex/orderMachine.test.ts, convex/lib/orderRules.ts, convex/lib/ledger.ts, convex/admin.ts, convex/deliveries.ts (`openDispute`, `approveDelivered`, `requestChanges`; models, do not edit), convex/posts.test.ts (`setup`, model for tests), components/admin/AdminDashboard.tsx, components/admin/RemovalReportList.tsx (model for confirm and reason boxes; copy, do not edit), components/video/SignedVideo.tsx (use as is)

**Build:**
- `convex/lib/orderRules.ts`: `partialRefundSplit(price, platformFee, remaining, refundAmount)` returns `{ refund, release, fee }` by the section 7 rule. It throws unless `refundAmount` is a whole number from 1 to `remaining - 1`.
- `convex/orderMachine.ts`:
  - New rows, `admin` only: `disputed` to `refunded`, to `revision_requested`, to `draft_approved` (`post_on_page`, `both`) and to `approved` (`deliver_to_brand`).
  - `refunded` joins the refund statuses. `transition` takes an optional `refundAmount`. For `disputed` to `refunded` with it, write the `refund`, then `release` and `fee` from `partialRefundSplit`.
  - The free-revision limit does not apply to `disputed` to `revision_requested`.
  - Update the doc comment that says 6.3 adds these moves.
- `convex/orderMachine.test.ts`: add the four rows to `ROWS`. Change "nothing moves a %s order out of disputed" so it allows only the new admin rows.
- `convex/admin.ts`:
  - `listDisputes` query: `null` unless an admin. Open disputes through `by_status`, oldest first: `disputeId`, `orderId`, `reason`, `fromStatus`, `createdAt`, `orderType`, `price`, `platformFee`, `held`, `revisionsUsed`, brief `title` and `requirements`, brand `businessName`, creator `displayName`, and the latest ready delivery's `deliveryId`, `version` and `notes` (or `null`). No keys.
  - `resolveDispute({ disputeId, outcome, note, refundAmount? })`: `outcome` is a `v.union` of `refund`, `partial_refund`, `revision` and `release`. `requireRole(ctx, ["admin"])`. The dispute must be `open` and its order `disputed`, else "This dispute is already closed." Trimmed `note` 1 to `ORDER_TEXT_MAX_CHARS`. `refundAmount` is required with `partial_refund` and rejected otherwise. Then:
    - `refund` / `partial_refund`: `transition` to `refunded` as `admin`, with `refundAmount` for a partial refund.
    - `revision`: needs a ready delivery. Inserts a `revisions` row for it with `note` as the feedback, then `transition` to `revision_requested`, leaving `revisionsUsed` unchanged.
    - `release`: `post_on_page` and `both` go to `draft_approved`; `deliver_to_brand` goes through `approveDelivered(ctx, orderId, "admin")`.
    - Patches the dispute to `status: "resolved"` and `resolution: note`.
- `components/admin/DisputeList.tsx`: one card per dispute. It shows the brief, brand → creator, reason, "Disputed from <status label>", the requirements (collapsed), the held amount, revisions used, and the latest version through `SignedVideo` with `deliveryId`. Four actions: "Refund ৳<held>"; "Partial refund", with an amount input that shows the brand and creator shares from `partialRefundSplit`; "Allow another revision"; "Release to creator". Each opens an inline confirm with a required note and a character counter. Show pending states, server errors and a "No open disputes" empty state.
- `AdminDashboard`: add "Disputes" to Order Management.

**Files:** convex/lib/orderRules.ts, convex/orderMachine.ts, convex/orderMachine.test.ts, convex/admin.ts, convex/disputes.test.ts, components/admin/DisputeList.tsx, components/admin/AdminDashboard.tsx, docs/v2/STATUS.md
**Data:** reads `disputes` (`by_status`), `briefs`, `deliveries` (`by_order`) and the profiles. Writes `disputes` (status and resolution) and `revisions`; writes `orders`, `ledgerEntries` and `orderEvents` through `transition`. No schema change.
**Config:** `ORDER_TEXT_MAX_CHARS`, `MAX_FREE_REVISIONS`
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand, a creator and an admin for the browser check
**Stop and ask if:** a dispute's `fromStatus` is not `draft_submitted`, `delivered` or `revision_requested`; the brand or creator order page seems to need a change; an admin freeze, a creator dispute or a new `disputes` field seems needed

**Acceptance:**
- convex-test (`convex/disputes.test.ts`), with price 999, fee 200 and a disputed order that has one ready version:
  - `refund`: the order is `refunded` with a `refund` of 999, the dispute is `resolved` with the note, and the event is by `admin`.
  - `partial_refund` of 499: `refund` 499, `release` 400 and `fee` 100, with nothing left held. Amounts 0, 999 and 1.5 are rejected.
  - `revision` with `revisionsUsed` at `MAX_FREE_REVISIONS`: the order is `revision_requested`, the count is unchanged, and the newest `revisions` row holds the note.
  - `release`: a `post_on_page` order goes to `draft_approved` with nothing released; a `deliver_to_brand` order ends `paid_out` with `release` 799 and `fee` 200.
  - Brand and creator callers are rejected, and `listDisputes` returns `null` to them and has no key fields. Resolving twice is rejected.
- `convex/orderMachine.test.ts`: brands, creators and `system` still cannot move a `disputed` order.
- In the browser: a dispute opened by a brand appears under "Disputes", and the admin plays the latest version and resolves it. The brand's and creator's order pages show the new status and money without a reload.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `6.3 Dispute handling — admin dispute list with the latest version; refund, partial refund, another revision or release through the machine; disputes resolved with the admin's note`

**Out of scope:** an admin freeze button, creator disputes (after `removed_early` or otherwise), disputes at `posted` (tech-stack.md section 10), showing the admin's note on the order pages, notifications.
