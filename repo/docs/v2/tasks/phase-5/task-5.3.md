## 5.3 Revision loop with versions and free-revision limit

**Goal:** the brand asks for changes with written feedback, up to `MAX_FREE_REVISIONS` times. The creator sees the feedback and uploads a new version, and both sides see every version with the feedback it got.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 5 (`revisions`) and 7 (`revision_requested` rows); convex/deliveries.ts, convex/deliveryActions.ts (only to confirm no change is needed), convex/orderMachine.ts (`transition`, revision check), convex/deliveries.test.ts, components/orders/DeliveryPanel.tsx

**Build:**
- `convex/schema.ts`: `revisions` as in section 5, index `by_order`.
- `convex/deliveries.ts`:
  - `requestChanges({ orderId, feedback })`: `requireRole(ctx, ["brand"])` on the caller's own order, status `draft_submitted` or `delivered`. The trimmed feedback must be 1 to `ORDER_TEXT_MAX_CHARS` characters.
    - When `revisionsUsed` already equals `MAX_FREE_REVISIONS`, throw "You've used all free revisions. Approve the video, or open a dispute if it doesn't follow the brief." This check runs before the machine's own check.
    - Otherwise insert a `revisions` row for the newest `ready` delivery, then `transition` to `revision_requested` as `brand` with `revisionsUsed + 1`.
  - `insertPending` and `submit` also accept `revision_requested`. The machine already sends it back to `draft_submitted` or `delivered` by order type.
  - `listForOrder`: each version gets `feedback` (the revision row for that delivery, or `null`). The result gets `revisionsUsed` and `maxFreeRevisions`.
- `components/orders/DeliveryPanel.tsx`:
  - Brand at `draft_submitted` or `delivered`: "Request changes (<n> of <max> free left)" opens a feedback box with a counter. At the limit, the button is replaced by the line "No free revisions left. Approve, or open a dispute if the brief wasn't followed."
  - Creator at `revision_requested`: the newest feedback in a highlighted box, then the uploader again ("Send version <n>").
  - History, newest first: each version with its player and, under it, "Changes requested: <feedback>".

**Files:** convex/schema.ts, convex/deliveries.ts, convex/deliveries.test.ts, components/orders/DeliveryPanel.tsx, docs/v2/STATUS.md
**Data:** `revisions` (new), index `by_order`; reads and writes `deliveries`; writes `orders`, `orderEvents` through `transition`
**Config:** `MAX_FREE_REVISIONS`, `ORDER_TEXT_MAX_CHARS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** paid extra revisions or a revision deadline seem needed, or `convex/deliveryActions.ts` turns out to need a change

**Acceptance:**
- convex-test:
  - `requestChanges` on `draft_submitted` moves the order to `revision_requested` with `revisionsUsed` 1, and the `revisions` row points to version 1.
  - The creator then uploads and submits, and the order is back at `draft_submitted` with version 2.
  - The same loop works for a `deliver_to_brand` order (`delivered` and back).
  - With `revisionsUsed` at `MAX_FREE_REVISIONS`, `requestChanges` throws the friendly message and the order does not change.
  - `requestChanges` is rejected for empty feedback, for a creator caller and on a `draft_approved` order.
  - `listForOrder` returns versions 2 and 1, with feedback on version 1 only, and `revisionsUsed` 1.
- In the browser, in two windows: the brand requests changes, the creator sees the feedback without a reload and sends version 2, and the brand sees both versions with the feedback under version 1.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.3 Revision loop with versions and free-revision limit — revisions table, requestChanges with a friendly limit message, re-upload from revision_requested, version history with feedback`
**Out of scope:** paid revisions, a deadline for revisions, admin-granted extra revisions (6.3), auto-approve (5.7).
