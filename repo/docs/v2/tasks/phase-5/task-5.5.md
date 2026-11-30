## 5.5 Live period: insights screenshot, brand confirmation, final release; early removal refunds the rest

**Goal:** once `liveUntil` passes, the creator sends an insights screenshot. The brand confirms it (`live_period` to `completed`), which releases the rest of the money. Before `liveUntil`, the brand can report the post removed with a screenshot (`live_period` to `removed_early`), which refunds what is still held.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 5 (`posts`), 6 (proof screenshots), 7 (`live_period` rows, Money rules) and 10 (`removed_early` question); convex/posts.ts, convex/posts.test.ts, convex/orderMachine.ts, convex/orders.ts (`getTimeline` return shape only), components/orders/PostPanel.tsx

**Build:**
- `convex/posts.ts`:
  - `allowProofUpload` and `createProofUploadUrl` take `kind` (`proof`, `insights`, `removal`). Keys become `orders/<orderId>/<kind>/<uuid>.<ext>`. Each kind has its own rule:
    - `proof`: the creator at `draft_approved`, as before.
    - `insights`: the creator at `live_period`, once `liveUntil` has passed, with no `insightsAt` yet.
    - `removal`: the brand at `live_period`, before `liveUntil`.
  - internal `saveInsights({ orderId, keys })`: the same checks as `insights`. Keys: 1 to `MAX_PROOF_IMAGES`, each starting with `orders/<orderId>/insights/`, no repeats. Sets `insightsKeys` and `insightsAt`. The status does not change.
  - action `submitInsights`: HEAD each key, as in `submitPost`, then call `saveInsights`.
  - Exported helper `completePost(ctx, order, actor)`: sets the post `status: "completed"`, then calls `transition` to `completed`. The machine writes the final `release` and `fee`. 5.7 reuses this helper.
  - `complete({ orderId })`: brand, own order, `live_period`, `insightsAt` set (otherwise "The creator hasn't sent the insights yet."). Calls `completePost`.
  - internal `saveRemoval({ orderId, keys })`: the same checks as `removal`. Keys start with `orders/<orderId>/removal/`. Sets `removalKeys`, `removedAt` and the post `status: "removed_early"`, then calls `transition` to `removed_early` as `brand`. The machine refunds what is still held.
  - action `reportRemoval`: HEAD each key, then call `saveRemoval`.
  - `getForOrder` adds `insightsAt`, `insightsCount`, `removedAt` and `removalCount`. `getProofUrl` accepts all three kinds.
- `components/orders/PostPanel.tsx`:
  - Creator during `live_period`, before `liveUntil`: "Keep the post up until <date>".
  - Creator after `liveUntil`: "Add your insights screenshot (views and reach)", with an uploader and a "Send insights" button.
  - Brand before `liveUntil`: "Report post removed", with a screenshot uploader and an inline confirm naming the refund ("Refunds ৳<remaining> to you"). Take `remaining` from `api.orders.getTimeline`.
  - Brand after insights: "Confirm and release ৳<finalRelease>". Before insights: "Waiting for the creator's insights".
  - At `completed` and `removed_early`: a summary line, plus "Show screenshots" for each kind.

**Files:** convex/posts.ts, convex/posts.test.ts, components/orders/PostPanel.tsx, docs/v2/STATUS.md
**Data:** writes the `posts` fields `insightsKeys`, `insightsAt`, `removalKeys`, `removedAt` and `status`. Writes `orders`, `ledgerEntries` and `orderEvents` through `transition`.
**Config:** `MAX_PROOF_IMAGES`, `PROOF_CONTENT_TYPES`, `PROOF_MAX_BYTES`, `STAY_UP_DAYS` (through `liveUntil`), `UPFRONT_PERCENT` (through `splitPayout`)
**Allowed new dependencies:** none
**Manual steps:** for the browser check, the user sets `liveUntil` on one test post to a past time in the Convex dashboard
**Stop and ask if:**
- the creator should be able to dispute a removal (6.3), or the insights never arriving needs handling (open question in section 10);
- a schema change seems needed.

**Acceptance:**
- convex-test, with fake timers, at price 999 after a confirmed post:
  - `saveInsights` before `liveUntil` is rejected; after it, the screenshot is stored and the status is still `live_period`.
  - `complete` before insights is rejected. After insights, it writes `release` 400 and `fee` 100, `ledgerTotals.remaining` is 0, and the order and post are both `completed`.
  - `saveRemoval` before `liveUntil` writes a `refund` of 500, and the order and post are both `removed_early`.
  - `saveRemoval` after `liveUntil` is rejected.
  - `saveRemoval` by the creator, and `saveInsights` by the brand, are rejected.
- In the browser, in two windows, on an order whose `liveUntil` was moved into the past in the Convex dashboard:
  - The creator sends insights, the brand confirms, and both timelines show "Completed" with "Released to creator" equal to `price - platformFee`.
  - On a second order inside its live period, the brand reports removal, and both pages show "Post removed early" with "Refunded to brand" equal to the amount the confirm named.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.5 Live period — insights screenshot after liveUntil, brand completion releasing the final share, early-removal report with screenshot refunding the rest`
**Out of scope:** auto-complete (5.7), creator disputes of a removal and admin review (6.3), checking views or reach automatically.
