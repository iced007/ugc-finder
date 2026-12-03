# Flow 01: One brand approval per order

Goal: the brand approves the draft. Everything after that moves on its own unless the brand reports a problem. Owner decision, 2026-12-03.

Run F.1 to F.5 in order, one per session. Each step leaves the app working.

Rules for every task here:

- **Draft or delivered video:** the brand has 48 hours, then it is approved automatically. One free round of changes.
- **Post:** the first part is paid 48 hours after posting, unless a report is waiting.
- **Finish:** the rest is paid at `liveUntil`, unless a report is waiting. Insights are optional.
- **Report:** today's removal report, which now also works on `posted` orders. It stops payment until an admin decides. No new table or status.
- **Unchanged:** the accept window, receipt rules, `STAY_UP_DAYS` and `UPFRONT_PERCENT`.
- **Campaign orders (Phase 10)** keep their own payment rules.
- **B.14:** the owner chose 48 hours over B.14's 3 days (2026-12-03). B.14 now changes only the accept window.

## F.1 Docs and rules

**Goal:** the project rules describe the new flow.

**Reads:** this file's rules; tech-stack.md sections 4 and 7; roadmap.md lines on the post flow, live period and timers

**Build:**
- `../CLAUDE.md` and `AGENTS.md` (keep them identical): the order rule says the upfront part is paid automatically after the report window, not "when the brand confirms the post". Proof stays manual: link, screenshots and brand reports.
- tech-stack.md section 4: `AUTO_APPROVE_DAYS` 2, `AUTO_APPROVE_REMINDER_DAYS` `[1, 40 / 24]`, `MAX_FREE_REVISIONS` 1.
- tech-stack.md section 7: `posted` to `live_period` and `live_period` to `completed` are `system` only; add `posted` to `removed_early` (admin, full refund). Update the reminder and timer lines. Mark all new rows planned (F.2 to F.5).
- roadmap.md: same wording for those lines.

**Files:** ../CLAUDE.md, AGENTS.md, docs/v2/tech-stack.md, docs/v2/roadmap.md, docs/v2/STATUS.md
**Data:** none
**Config:** documents the three names above
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** another doc sets a different brand-decision time

**Acceptance:**
- `diff ../CLAUDE.md AGENTS.md` prints nothing.
- No rule in the changed files says the brand must confirm a direct-hire post or its completion.

**STATUS line:** `F.1 Docs and rules — one brand approval, automatic payment unless a report is waiting`

**Out of scope:** code, Phase 10 text.

## F.2 Shorter draft review

**Goal:** brands get 48 hours and one free round of changes.

**Reads:** this file's rules; tech-stack.md section 4; convex/notifications.ts, convex/orderMachine.ts; the files below

**Build:**
- `convex/lib/config.ts`: the three values from F.1. This replaces the values from 5.1, 5.7 and 7.3b.
- `convex/notifications.ts`: reminders only for `draft_submitted` and `delivered`.
- `DeliveryPanel.tsx`: the reminder reads "1 day left", not "1 days left". Before a brand asks for changes: "This is your only free round. List every change."
- Tests use config names, not fixed numbers.
- No migration. Orders already waiting keep their old deadline. An order that already used one revision gets no more.

**Files:** convex/lib/config.ts, convex/notifications.ts, components/orders/DeliveryPanel.tsx, convex/notifications.test.ts, convex/deliveries.test.ts, convex/orderTimers.test.ts, docs/v2/STATUS.md
**Data:** none
**Config:** changes `AUTO_APPROVE_DAYS`, `AUTO_APPROVE_REMINDER_DAYS`, `MAX_FREE_REVISIONS`
**Allowed new dependencies:** none
**Manual steps:** the owner signs in as a brand with a draft to review
**Stop and ask if:** another test or file fails on the new numbers

**Acceptance:**
- convex-test: a draft is approved at 48 hours, not before. The first change request works; the second is rejected.
- convex-test: reminders fire at about 24 and 40 hours (the hourly job), and none for `posted` or `live_period`.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `F.2 Shorter draft review — 48 hours, reminders at 24 and 40 hours, one free revision`

**Out of scope:** skipping draft review for trusted creators.

## F.3 Automatic finish and post reports

**Goal:** live orders finish on time without the brand, and a brand can report a bad post before any payment.

**Reads:** this file's rules; tech-stack.md section 7; the files below

**Build:**
- `convex/orderMachine.ts`: `posted` to `removed_early`, actor `admin`.
- `convex/posts.ts`:
  - `confirmPost` schedules `autoComplete` at `liveUntil`, or now if that has passed.
  - `saveInsights` no longer sets a timer. Insights can be sent after `liveUntil` in `live_period` or `completed`.
  - A brand may report a `posted` order, or a live one before `liveUntil`. The report clears `autoApproveAt`.
  - Admin approval of a report on either status moves to `removed_early`, which refunds what is held.
  - Admin rejection: a `posted` order goes to `live_period` at once (`system`); a live order past `liveUntil` completes at once.
  - `confirm` throws while a report waits.
- `convex/orderTimers.ts`: `autoConfirmPost` skips a waiting report. `autoComplete` checks status, `liveUntil` and no waiting report; it no longer needs insights or `autoApproveAt`. Internal `scheduleLiveEnds` schedules it for every `live_period` order. Safe to run again.

**Files:** convex/orderMachine.ts, convex/posts.ts, convex/orderTimers.ts, convex/orderMachine.test.ts, convex/posts.test.ts, convex/orderTimers.test.ts, docs/v2/STATUS.md
**Data:** none
**Config:** uses `AUTO_APPROVE_DAYS`, `STAY_UP_DAYS`
**Allowed new dependencies:** none
**Manual steps:** after the push, the owner runs `npx convex run orderTimers:scheduleLiveEnds` once on each deployment. This finishes live orders already past `liveUntil` and pays their simulated balance.
**Stop and ask if:** a schema change seems needed, or campaign orders already exist in code

**Acceptance:**
- convex-test: with no brand action and no insights, the first part is paid 48 hours after posting and the rest at `liveUntil`. Running each timer twice pays once.
- convex-test: a report on a `posted` order stops payment. Approval refunds the full hold; rejection pays the first part.
- convex-test: a report still waiting at `liveUntil` holds the rest. Rejection then pays it; approval refunds it.
- convex-test: `scheduleLiveEnds` finishes an old live order once. Creators cannot report; other brands cannot report.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `F.3 Automatic finish and post reports — live orders complete at liveUntil, reports on posted orders stop payment`

**Out of scope:** removing `confirm` and `complete` (F.5), UI.

## F.4 Order pages and wording

**Goal:** the pages show one brand approval and a clear way to report a problem.

**Reads:** this file's rules; brand.md (Voice); convex/posts.ts (`getForOrder`, `listRemovalReports`); the files below

**Build:**
- `PostPanel.tsx`: remove `ConfirmPost` and `CompletePost`. The brand sees "Report a problem" on `posted` orders and on live orders before `liveUntil`.
- On `posted`, both sides see when the first part is paid. On `live_period`, they see when the rest is paid. With a waiting report they see "Payment is on hold while an admin reviews this." instead.
- The form asks for a screenshot and covers a missing, wrong or removed post. The creator's insights form is marked optional and also shows on `completed`.
- `RemovalReportList.tsx`: titled "Post reports"; works with no `liveUntil`; approval says it returns everything still on hold. `AdminDashboard.tsx`: same tab name.
- `lib/orderStatus.ts`: `posted` reads "Posted, payment scheduled". `HowItWorks.tsx` and `HowPictures.tsx`: the first part is paid after the post is up and no problem is reported.

**Files:** components/orders/PostPanel.tsx, components/admin/RemovalReportList.tsx, components/admin/AdminDashboard.tsx, lib/orderStatus.ts, components/landing/HowItWorks.tsx, components/landing/HowPictures.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the owner signs in as brand, creator and admin with a `posted` and a `live_period` order
**Stop and ask if:** a report seems to need a text reason stored in the schema

**Acceptance:**
- No confirm or complete button after the draft. A report replaces the payment date with the on-hold message.
- The creator can send insights after completion, or never.
- Any screen that shows an amount also shows `SIMULATED_PAYMENT_NOTE`.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `F.4 Order pages and wording — payment dates and Report a problem replace the confirm buttons`

**Out of scope:** new notification types.

## F.5 Remove the old confirmations

**Goal:** a brand can no longer move an order after the draft except by reporting a problem.

**Reads:** this file's rules; tech-stack.md section 7; the files below

**Build:**
- `convex/posts.ts`: delete `confirm` and `complete`.
- `convex/orderMachine.ts`: `posted` to `live_period` and `live_period` to `completed` allow `system` only.
- `convex/seed.ts`: those two steps use `system`, and demo posts drop `brandConfirmedAt`. The optional schema field stays for old rows.
- Tests that confirm or complete as a brand use the timers instead.

**Files:** convex/posts.ts, convex/orderMachine.ts, convex/seed.ts, convex/posts.test.ts, convex/orderMachine.test.ts, convex/ledger.test.ts, convex/orderTimers.test.ts, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** another file still calls `posts.confirm` or `posts.complete`, or another test fails

**Acceptance:**
- convex-test: a brand cannot make either move; the system can. Ledger totals match the old split.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `F.5 Remove the old confirmations — payment moves after the draft are system only`

**Out of scope:** removing `brandConfirmedAt` from the schema.
