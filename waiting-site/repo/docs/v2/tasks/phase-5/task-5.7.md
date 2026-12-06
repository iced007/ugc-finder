## 5.7 Auto-approve and auto-confirm timers with day 3 and day 6 reminders; dispute pauses them

**Goal:** a brand that never answers no longer holds the creator's money. Each brand decision happens automatically `AUTO_APPROVE_DAYS` after it starts:
- draft review (`draft_submitted` to `draft_approved`);
- delivered video (`delivered` to `approved` to `paid_out`);
- post confirmation (`posted` to `live_period`);
- completion (`live_period` to `completed` once insights are in).

Both sides see the countdown, and the brand sees reminders on days 3 and 6. A dispute stops the timer.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 4 (`AUTO_APPROVE_DAYS`), 5 (`orders.autoApproveAt`) and 7 (the planned 5.7 timer rule); convex/orderTimers.ts and convex/orderTimers.test.ts (model and place for the new timers), convex/deliveries.ts (`submit`, `approve`, `approveDelivered`, `requestChanges`, `openDispute`, `listForOrder`), convex/posts.ts (`insertPost`, `confirm`, `confirmPost`, `saveInsights`, `complete`, `completePost`, `saveRemoval`, `getForOrder`), convex/orderMachine.ts (`transition` fields), components/orders/DeliveryPanel.tsx, components/orders/PostPanel.tsx

**Build:**
- `convex/lib/config.ts`: add `AUTO_APPROVE_DAYS` (7) and `AUTO_APPROVE_REMINDER_DAYS` (`[3, 6]`).
- Starting a decision sets `autoApproveAt` = now + `AUTO_APPROVE_DAYS` and schedules its handler with `ctx.scheduler.runAt`:
  - `deliveries.submit` passes it in the `transition` fields and schedules `autoApprove`.
  - `posts.insertPost` does the same and schedules `autoConfirmPost`.
  - `posts.saveInsights` patches `orders.autoApproveAt` directly, because the status does not change, and schedules `autoComplete`.
- Ending a decision clears it: `approve`, `requestChanges`, `openDispute`, `confirm`, `complete` and `saveRemoval` pass `autoApproveAt: undefined` in their `transition` fields.
- `convex/orderTimers.ts`: three internal mutations. Each does nothing unless the order is still in the expected state and `autoApproveAt` is set and at or before now:
  - `autoApprove`: at `draft_submitted`, `transition` to `draft_approved` as `system`. At `delivered`, `approveDelivered(ctx, orderId, "system")`.
  - `autoConfirmPost`: at `posted`, `confirmPost(ctx, order, "system")`.
  - `autoComplete`: at `live_period`, with the post's `insightsAt` set, `completePost(ctx, order, "system")`.
- `listForOrder` and `getForOrder` return the order's `autoApproveAt`.
- `components/orders/DeliveryPanel.tsx`: export an `AutoApproveNotice` component (props `autoApproveAt`, `viewer`, `what`, for example "the draft is approved").
  - Brand view: "If you don't answer, <what> on <date>." From day `AUTO_APPROVE_REMINDER_DAYS[0]` it becomes an amber "Reminder: <n> days left to review". From day `[1]` it becomes a red "Last day to review".
  - Creator view: "If the brand doesn't answer, <what> on <date>."
  - Show it in both panels next to the brand's buttons. Don't show it when `autoApproveAt` is missing.
- `components/orders/PostPanel.tsx`: import and show `AutoApproveNotice` at `posted`, and at `live_period` after insights.

**Files:** convex/lib/config.ts, convex/orderTimers.ts, convex/orderTimers.test.ts, convex/deliveries.ts, convex/posts.ts, components/orders/DeliveryPanel.tsx, components/orders/PostPanel.tsx, docs/v2/STATUS.md
**Data:** `orders.autoApproveAt`. Writes `orders`, `posts`, `ledgerEntries` and `orderEvents` through `transition` and the helpers.
**Config:** adds `AUTO_APPROVE_DAYS`, `AUTO_APPROVE_REMINDER_DAYS`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:**
- reminders seem to need email, push or a notifications table (that is 7.3);
- a timer must be cancelled rather than ignored;
- the creator's missing insights should start a timer (open question in section 10).

**Acceptance (convex-test in convex/orderTimers.test.ts with fake timers):**
- Draft review:
  - A submitted draft with no brand answer is `draft_approved` after 7 days, by `system`.
  - A draft the brand approved earlier is not changed when the timer runs.
  - After request changes and a new version, the first timer does nothing, and the second approves at its own time.
- Delivered video: a `deliver_to_brand` video ends in `paid_out` after 7 days, with `release` 799 and `fee` 200 at 999.
- Dispute: a draft disputed on day 2 is still `disputed` after day 7, and `autoApproveAt` is cleared.
- Post: a post with no brand answer is `live_period` after 7 days, with the upfront `release`, and `brandConfirmedAt` stays unset.
- Completion: `autoComplete` does nothing without insights. With insights, the order is `completed` after 7 days.
- In the browser: the brand's order page shows the countdown next to the review buttons, and the creator's page shows the matching line.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.7 Auto-approve and auto-confirm timers — autoApproveAt set and cleared per brand decision, autoApprove/autoConfirmPost/autoComplete with idempotent checks, in-app countdown with day 3 and day 6 reminders, disputes stop them`
**Out of scope:** email, push or stored notifications (7.3), restarting timers after a dispute (6.3), a timer for missing insights, changing the Phase 4 timers.
