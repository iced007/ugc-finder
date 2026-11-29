## 3.3 Creator's incoming orders list (read-only)

**Goal:** a creator sees every order sent to them, with the brief, at `/creator/orders`. Nothing can be accepted or declined yet.

**Reads:** spec 3.2a, convex/orders.ts, convex/briefs.ts, convex/lib/roles.ts, convex/orders.test.ts, app/creator/page.tsx, components/creator/SampleList.tsx (pattern for list cards), components/dashboard/DashboardShell.tsx

**Build:**
- `convex/orders.ts`: `listForCreator` query, `null` for a signed-out or non-creator caller. Uses `by_creator`, newest first, skips `draft`. Each item: order `_id`, `orderType`, `price`, `status`, the brief's `title`, `product`, `goals`, `tone`, `requirements`, `referenceLinks`, `deadline`, `productType`, `declaredValue`, and the brand's `businessName`. No user IDs.
- `components/creator/IncomingOrderList.tsx`: one card per order with brand name, title, order type, price, deadline, product type with declared value when set, and the brief text (collapsed on phones, "Show brief" to open). Reference links open in a new tab with `rel="noopener noreferrer"`. Status label: `awaiting_payment` shows "Waiting for brand payment"; any other status shows its name. A one-line note: "You can accept or decline once the brand has paid." Empty state: "No orders yet".
- `app/creator/orders/page.tsx`: creator-only (redirect like `app/creator/page.tsx`).
- `components/dashboard/DashboardShell.tsx`: add "Orders" (`/creator/orders`) to the creator nav.
- `app/creator/page.tsx`: the Orders stat card shows the number of orders from `listForCreator` and links to `/creator/orders`.

**Files:** convex/orders.ts, convex/orders.test.ts, components/creator/IncomingOrderList.tsx, app/creator/orders/page.tsx, components/dashboard/DashboardShell.tsx, app/creator/page.tsx, docs/v2/STATUS.md
**Data:** reads `orders`, `briefs`, `brandProfiles`
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** the creator page needs an action button, or the list needs a field not in tech-stack.md section 5

**Acceptance:**
- convex-test: a creator sees only orders sent to them, with the brief fields and brand name; a brand caller gets `null`; a `draft` order is not listed.
- In the browser, the order sent in 3.2b appears on `/creator/orders` with "Waiting for brand payment", and the dashboard Orders card shows 1.
- A brand opening `/creator/orders` is redirected.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `3.3 Creator's incoming orders list — role-checked listForCreator, /creator/orders read-only cards, Orders nav and stat card`
**Out of scope:** accept or decline buttons (4.5), an order detail page (4.8), notifications (7.3), the brand's own orders page.
