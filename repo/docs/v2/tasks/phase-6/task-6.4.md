## 6.4 Activity log of state changes

**Goal:** an admin pages through every order status change on the platform, newest first, filtered by who made it, and opens the same log for one order from the order list.

**Reads:** task-6.1.md (phase decisions); tech-stack.md sections 5 (`orderEvents`) and 7 (Actors); convex/admin.ts, convex/admin.test.ts, convex/schema.ts (`orderEvents`), lib/orderStatus.ts, components/admin/AdminDashboard.tsx, components/admin/OrderList.tsx

**Build:**
- `convex/schema.ts`: add index `by_actor` on `orderEvents`.
- `convex/admin.ts`: `listEvents({ orderId?: v.string(), actor?, paginationOpts })`. `actor` is a `v.union` of `brand`, `creator`, `admin` and `system`. Newest first:
  - with `orderId`: normalize it (a malformed ID gives an empty finished page), then use `by_order`. With `actor` too, add a `.filter` on `actor`; this is the one allowed `.filter`, because one order has few events;
  - with only `actor`: use `by_actor`; with neither: all events.
  - Each row: `_id`, `createdAt`, `orderId`, `from`, `to`, `actor`, brief `title`, brand `businessName` and creator `displayName` (with the 6.1 fallbacks). Look up each order, brief and profile once per page.
- `components/admin/ActivityLog.tsx`: takes `orderId?` and `onShowAll`.
  - Actor buttons (All, Brand, Creator, Admin, Automatic) with `aria-pressed`.
  - Rows: "<date and time> · <title> · <brand> → <creator>", then "<from label> → <to label>", then the actor label from `actorLabel`.
  - With `orderId`: the heading "Activity for <title>" and a "Show all activity" button that calls `onShowAll`.
  - Loading, "No activity" empty state, "Load more".
- `components/admin/OrderList.tsx`: an "Activity" button on each card (at least 44px) that calls a new `onShowActivity(orderId)` prop.
- `AdminDashboard`: add "Activity log" to Order Management. Keep the selected `orderId` in state: "Activity" on an order card opens the log for that order, while the menu item and "Show all activity" open it for all orders.

**Files:** convex/schema.ts, convex/admin.ts, convex/admin.test.ts, components/admin/ActivityLog.tsx, components/admin/OrderList.tsx, components/admin/AdminDashboard.tsx, docs/v2/STATUS.md
**Data:** reads `orderEvents` (`by_order`, and `by_actor`, which is new), `orders`, `briefs`, `brandProfiles` and `creatorProfiles`. Writes nothing.
**Config:** `ADMIN_PAGE_SIZE`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the index; the user signs in with an admin account for the browser check
**Stop and ask if:** the log seems to need admin actions that are not status changes (creator or sample approval, removal decisions), the name of the admin who acted, or ledger amounts per row

**Acceptance:**
- convex-test (`convex/admin.test.ts`), with two orders moved through `transition` by `brand`, `creator` and `system`:
  - `listEvents` returns an empty finished page to a brand, a creator and a signed-out caller, and for a malformed `orderId`.
  - With no filter, it returns every event newest first. `{ actor: "system" }` returns only `system` events. `{ orderId }` returns only that order's events, and `{ orderId, actor: "brand" }` only its brand events.
- In the browser: "Activity log" lists recent changes with readable labels. The actor buttons narrow the list. "Activity" on an order in "All orders" opens that order's log, and "Show all activity" returns to the full log.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `6.4 Activity log of state changes — paginated admin log of orderEvents by actor or order, Activity button on the order list, orderEvents by_actor index`

**Out of scope:** logging admin actions that are not status changes, recording which admin acted, export, date filters, ledger amounts per row.
