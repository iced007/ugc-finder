## 5.12 Removal review states on the order pages

**Goal:** brand and creator see that a removal report is waiting, rejected or approved.

**Reads:** task-5.10.md, task-5.11.md; components/orders/PostPanel.tsx, components/brand/BrandOrderView.tsx (`REFUND_RULES`)

**Build:**
- `PostPanel`, brand's report: the confirm line becomes "An admin will review this. If approved, ৳<remaining> is refunded to you.", button "Yes, send report".
- While `pending`, both sides see "Removal reported. An admin is reviewing it." The brand sees no report button, no "Confirm and release" button and no countdown. The creator can still send insights.
- When `rejected`, both sides see "Removal report rejected: <reason>". The brand's usual buttons return (report only before `liveUntil`).
- At `removed_early`: "Removal approved. The amount still held was refunded to the brand."
- `BrandOrderView`: the removal refund rule says the refund follows an admin's approval.

**Files:** components/orders/PostPanel.tsx, components/brand/BrandOrderView.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** the creator needs to reply with text or screenshots

**Acceptance:**
- In the browser, in two windows: a report shows the waiting line on both pages without a reload, with no refund in either timeline.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.12 Removal review states — waiting, rejected and approved lines on both order pages, updated report confirm and refund rule`

**Out of scope:** the admin screen (5.13), creator disputes (6.3).
