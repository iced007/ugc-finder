## 5.13 Admin removal report list

**Goal:** an admin reviews pending removal reports in the admin dashboard and approves or rejects each.

**Reads:** task-5.11.md; components/admin/AdminDashboard.tsx, components/admin/CreatorReviewList.tsx (model for list and tabs), components/orders/PostPanel.tsx (`Screenshots`, model; copy, do not edit)

**Build:**
- `components/admin/RemovalReportList.tsx`: from `listRemovalReports`. Each card shows the brief, brand, creator, post link (new tab, `rel="noopener noreferrer"`), posted, live-until and reported times, the amount held, and "Show screenshots" for `proof`, `insights` and `removal` through `getProofUrl`.
- "Approve and refund ৳<held>" with an inline confirm; "Reject" opens a reason box with a counter. Pending states and server errors. Empty state: "No removal reports waiting".
- `AdminDashboard`: a section "Order Management" with the item "Removal reports" that shows the list.

**Files:** components/admin/RemovalReportList.tsx, components/admin/AdminDashboard.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** `ORDER_TEXT_MAX_CHARS`
**Allowed new dependencies:** none
**Manual steps:** the user signs in with an admin account for the browser check
**Stop and ask if:** the dashboard cannot show a non-creator view without a change to another file

**Acceptance:**
- In the browser: a pending report appears, approving it shows "Post removed early" with the refund on both order pages, and rejecting another shows the reason there.
- A non-admin opening `/admin` is redirected as before.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.13 Admin removal report list — pending reports with screenshots, approve with refund or reject with reason`

**Out of scope:** other order or dispute management (Phase 6).
