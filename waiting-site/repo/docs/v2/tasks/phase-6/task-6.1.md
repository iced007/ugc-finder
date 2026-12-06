# Phase 6: Admin dashboard

Goal of the phase: the operator can see and control everything. Demo: an admin views revenue and resolves a disputed order. See [roadmap](../../roadmap.md#phase-6-admin-dashboard-m).

Decisions behind this phase (read once; each spec repeats what it needs):

- **One spec per task, no subtasks.** Each task ticks its own line in `docs/v2/STATUS.md`. Run 6.1 to 6.4 in order, one per session: they all edit `convex/admin.ts` and `components/admin/AdminDashboard.tsx`, 6.1 creates `convex/admin.test.ts`, and 6.4 edits 6.1's order list. A task that goes past 8 files or 300 changed lines stops and proposes a split, as AGENTS.md says.
- **Docs are already updated.** tech-stack.md sections 4, 5, 7 and 10 describe the Phase 6 config names, indexes, dispute fields, dispute moves and the partial refund rule as "planned (6.x)". Tasks build to them and do not edit tech-stack.md.
- **Where the code goes.** Admin queries and mutations go in `convex/admin.ts`, next to its `isAdmin` helper. Tests go in `convex/admin.test.ts` (6.3 uses its own `convex/disputes.test.ts`). Each admin view is one component in `components/admin/`, opened from `SECTIONS` in `AdminDashboard.tsx`. Every new view ID needs an `ICON_PATHS` entry, because the index cards draw the icon by view ID.
- **Admin queries.** They return `null` to anyone but an admin. Paginated ones return an empty finished page instead (`{ page: [], isDone: true, continueCursor: "" }`), because `usePaginatedQuery` cannot take `null`. They may return user and order IDs (admins only) but never storage keys.
- **Paging and filters.** `.paginate(paginationOpts)` with `paginationOptsValidator`, newest first; in the UI `usePaginatedQuery` with `initialNumItems: ADMIN_PAGE_SIZE` and a "Load more" button. Each filter goes through an index, never `.filter`, unless a spec says otherwise.
- **Labels and formats.** Status and actor labels come from `lib/orderStatus.ts` (`STATUS_LABELS`, `actorLabel`). Dates and `৳` amounts are formatted as in `components/admin/RemovalReportList.tsx` (copy the formatters; do not import from or edit that file).
- **Freeze.** `disputed` is the freeze: opening a dispute clears `autoApproveAt`, timer handlers recheck the status, and no brand or creator move leaves `disputed`. Phase 6 adds no admin freeze button (tech-stack.md section 10 holds that question).
- **No admin order page.** Admins see orders through the lists. The brand and creator order pages stay party-only.
- **Not in this phase:** editing or suspending users, CSV export, notifications (7.3), showing the admin's dispute note on the order pages.

## 6.1 Lists and filters for orders, users and creators

**Goal:** an admin pages through every order, filtered by status, and every user, filtered by role, with each creator's profile and approval state, in the admin dashboard.

**Reads:** this file's decisions; tech-stack.md sections 4, 5 (`users`, `orders`, `creatorProfiles`, `brandProfiles`) and 7 (Statuses); convex/admin.ts, convex/schema.ts, convex/lib/config.ts, convex/lib/ledger.ts (`ledgerTotals`), convex/posts.ts (`listRemovalReports`, model for joining brief, brand and creator names), convex/posts.test.ts (`setup`, model for tests), lib/orderStatus.ts, components/admin/AdminDashboard.tsx, components/admin/RemovalReportList.tsx (model for cards, dates and amounts; copy, do not edit)

**Build:**
- `convex/schema.ts`: export the `orderStatus` validator; add index `by_role` on `users`.
- `convex/lib/config.ts`: add `ADMIN_PAGE_SIZE` (20).
- `convex/admin.ts`:
  - `listOrders({ status?: orderStatus, paginationOpts })`: through `by_status` when `status` is set, else all orders; newest first. Each row: `_id`, `status`, `orderType`, `price`, `held` (`ledgerTotals(...).remaining`), `createdAt` (`_creationTime`), brief `title`, brand `businessName` and creator `displayName` (each falls back to the user's `username`, then "No profile").
  - `listUsers({ role?: "creator" | "brand" | "admin" | "none", paginationOpts })`: through `by_role` (`"none"` matches a missing `role`), else all users; newest first. Each row: `_id`, `username`, `email`, `role`, `createdAt`, and `profile`: for creators `{ displayName, pricePerVideo, approved }`, for brands `{ businessName }`, otherwise or with no profile `null`.
- `components/admin/OrderList.tsx`: a status `<select>` ("All statuses", then every status by its label). Cards: title, brand → creator, order type ("Post on page", "Deliver to brand", "Both"), price, held now, status label, created date. Loading, "No orders" empty state, "Load more".
- `components/admin/UserList.tsx`: role buttons (All, Creators, Brands, Admins, No role) with `aria-pressed`. Rows: username (or "No username"), email, role (or "No role"), joined date; creators add display name, price and "Approved", "Waiting for approval" or "No profile yet"; brands add the business name or "No profile yet". Loading, "No users" empty state, "Load more".
- `AdminDashboard`: "All orders" in Order Management; a new section "User Management" (menu "Users") with "All users". Creator approval stays in Creator Management.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/admin.ts, convex/admin.test.ts, components/admin/OrderList.tsx, components/admin/UserList.tsx, components/admin/AdminDashboard.tsx, docs/v2/STATUS.md
**Data:** reads `orders` (`by_status`), `users` (`by_role`, new), `briefs`, `brandProfiles`, `creatorProfiles` (`by_user`), `ledgerEntries` (`by_order`). Writes nothing.
**Config:** adds `ADMIN_PAGE_SIZE`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the index; the user signs in with an admin account for the browser check
**Stop and ask if:** a filter seems to need `.filter` or an index not in tech-stack.md section 5, or a search box seems needed

**Acceptance:**
- convex-test (`convex/admin.test.ts`):
  - `listOrders` and `listUsers` return an empty finished page to a brand, a creator and a signed-out caller.
  - With orders at `draft_submitted` and `disputed`, `listOrders({ status: "disputed" })` returns only the disputed one, and `held` equals the price after a hold.
  - `listUsers({ role: "creator" })` returns only creators, with `approved` from the profile; `{ role: "none" }` returns a user with no role; no row has a storage key.
- In the browser: "All orders" lists orders newest first and the status filter narrows them; "All users" with "Creators" shows each creator's approval state; "Load more" appears past 20 rows.
- A non-admin opening `/admin` is redirected as before.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `6.1 Lists and filters for orders, users and creators — paginated admin order list by status and user list by role with creator approval state, users by_role index`

**Out of scope:** search, editing or suspending users, an admin order detail page, the activity link on order rows (6.4), ledger totals (6.2), disputes (6.3).
