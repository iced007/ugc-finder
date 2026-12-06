# 7.3 Notifications

Decisions: task-7.1.md. In-app only, no email. A row stores what happened; the UI turns it into words (7.3c).

## 7.3a Notifications backend

**Goal:** order changes and notes create notifications for the people they affect.

**Reads:** task-7.1.md decisions; tech-stack.md sections 4, 5 (`notifications`) and 7 (Actors); convex/schema.ts, convex/orderMachine.ts, convex/messages.ts, convex/lib/roles.ts, convex/orders.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `notifications` as in section 5. `convex/lib/config.ts`: add `NOTIFICATION_LIST_SIZE`, `NOTIFICATION_UNREAD_CAP`.
- `convex/lib/notify.ts`: `notify(ctx, userId, fields)` inserts an unread row. `notifyOrderStatus(ctx, order, to, actor)`: a brand's move notifies the creator, a creator's move notifies the brand, `admin` and `system` moves notify both. It skips `draft` to `cancelled`, `received` and `approved` (the next move follows at once).
- `convex/orderMachine.ts`: `transition` calls `notifyOrderStatus` after it writes the `orderEvents` row.
- `convex/messages.ts`: `send` notifies the other side with kind `note`, unless that person already has an unread `note` for this order.
- `convex/notifications.ts`: `listMine` query (`null` signed out) returns `{ unread, items }`: `unread` counted up to `NOTIFICATION_UNREAD_CAP + 1`, and the newest `NOTIFICATION_LIST_SIZE` items with the order's brief title (no user IDs). `markRead({ ids })` (`requireUser`; up to `NOTIFICATION_LIST_SIZE` IDs, ignores rows that are not the caller's) and `markAllRead()` (the newest `NOTIFICATION_LIST_SIZE` unread rows per call).

**Files:** convex/schema.ts, convex/lib/config.ts, convex/lib/notify.ts, convex/orderMachine.ts, convex/messages.ts, convex/notifications.ts, convex/notifications.test.ts, docs/v2/STATUS.md
**Data:** writes `notifications` (new)
**Config:** adds `NOTIFICATION_LIST_SIZE`, `NOTIFICATION_UNREAD_CAP`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** an existing test fails for a reason other than a missing table

**Acceptance:**
- convex-test (call `transition` in `t.run`, not `orders.pay` or `orders.accept`, whose arguments change in 7.8b): paying notifies only the creator; accepting notifies only the brand; `expireAcceptWindow` notifies both. A rejected transition creates nothing.
- Two notes in a row give one unread notification; after it is read, a third note gives a new one.
- `listMine` returns only the caller's rows and `null` signed out. `markRead` on another user's row changes nothing.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.3a Notifications backend — notifications table, order status and note notifications from transition and messages.send, listMine and mark read`

**Out of scope:** email, push, deleting old rows, removal reports, shipment stages that don't change the status.

## 7.3b Approval notifications and decision reminders

**Goal:** creators hear about admin decisions, and brands get the day 3 and day 6 reminders before an automatic decision.

**Reads:** task-7.1.md decisions; tech-stack.md section 7 (**planned (5.7)** timers); convex/lib/notify.ts, convex/notifications.ts, convex/notifications.test.ts, convex/admin.ts (`setSampleReview`, `setCreatorApproval`), convex/crons.ts, convex/lib/config.ts

**Build:**
- `convex/admin.ts`: `setSampleReview` notifies the creator (`sample_reviewed`, `outcome`). `setCreatorApproval` notifies on a change to approved (`profile_approved`); repeating a decision that changes nothing notifies nobody.
- `convex/lib/config.ts`: add `REMINDER_CRON_MINUTES`, `REMINDER_BATCH_SIZE`.
- `convex/notifications.ts`: internal `sendReminders()`. For orders at `draft_submitted`, `delivered`, `posted` and `live_period` with `autoApproveAt` in the future (through `by_status`, up to `REMINDER_BATCH_SIZE` per status): the decision started at `autoApproveAt - AUTO_APPROVE_DAYS`. Take the latest day of `AUTO_APPROVE_REMINDER_DAYS` already reached. If the order has no `decision_reminder` with that `day` and `autoApproveAt`, notify the brand.
- `convex/crons.ts`: run it every `REMINDER_CRON_MINUTES`.

**Files:** convex/admin.ts, convex/notifications.ts, convex/notifications.test.ts, convex/crons.ts, convex/lib/config.ts, docs/v2/STATUS.md
**Data:** writes `notifications`
**Config:** adds `REMINDER_CRON_MINUTES`, `REMINDER_BATCH_SIZE`; uses `AUTO_APPROVE_DAYS`, `AUTO_APPROVE_REMINDER_DAYS`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a reminder seems to need a new index

**Acceptance:**
- convex-test: an order 3 days into its wait gets one reminder however often `sendReminders` runs, and a second one on day 6. An order 1 day in, and a `disputed` one, get none. A new version with a new `autoApproveAt` is reminded again.
- Approving a creator twice notifies once. Declining a sample stores `outcome: "declined"`.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.3b Approval notifications and decision reminders — sample and profile review notifications, hourly day 3 and day 6 brand reminders`

**Out of scope:** removing the existing reminder lines on the order pages.

## 7.3c Notification bell

**Goal:** brands and creators see a bell with an unread count and open the related page from it.

**Reads:** task-7.1.md decisions; brand.md (Colour, Voice, Payments are simulated); convex/notifications.ts, lib/orderStatus.ts, components/dashboard/DashboardShell.tsx

**Build:**
- `lib/notificationText.ts`: turns an item and the viewer's role into a line and a link: orders to `/<role>/orders/<orderId>`, samples to `/creator/samples`, profile approval to `/creator`. Status lines use `STATUS_LABELS`.
- `components/dashboard/NotificationBell.tsx`: a 44px button with an accessible name that includes the count ("9+" above `NOTIFICATION_UNREAD_CAP`). It opens a panel listing items with their time (Asia/Dhaka) and an unread mark, "Mark all as read", and an empty state. Tapping an item marks it read and opens its link. Escape and a tap outside close the panel and return focus to the bell. At 360px the panel fits the screen width.
- `DashboardShell`: the bell next to "Sign out".

**Files:** lib/notificationText.ts, components/dashboard/NotificationBell.tsx, components/dashboard/DashboardShell.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** uses `NOTIFICATION_UNREAD_CAP`
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand and a creator in two windows
**Stop and ask if:** the admin page seems to need the bell

**Acceptance:**
- The brand pays and the creator's count rises without a reload; tapping the item opens the order and lowers the count.
- "Mark all as read" clears the count. The panel works with the keyboard alone.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.3c Notification bell — live unread count, notification panel and links in the dashboard shell`

**Out of scope:** an admin bell, sounds, browser push, settings.
