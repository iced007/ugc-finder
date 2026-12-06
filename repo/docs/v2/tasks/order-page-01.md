# Order page: tabs and a side chat

Owner decision (2026-12-05): the order page put the summary, timeline and chat above the panel for the current step, so the step was pushed down at every phase and the chat (a fixed 320px box) took most of a phone screen. The page gets tabs, with the chat as a column on the right from 1024px.

## O.1 Order page tabs

**Goal:** on both order pages the current step is right under the order summary, and the chat never pushes it down.

**Reads:** brand.md "Shape, spacing and depth"; components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, components/orders/OrderNotes.tsx

**Build:**
- components/orders/OrderTabs.tsx: a short summary card, then tabs **Next step · Messages · Timeline · Details** (`role="tablist"`, arrow keys move between tabs, 44px tabs). Hidden panels stay mounted so uploads and typed messages survive a tab switch. The Messages tab shows how many messages from the other side came after the viewer's last one.
- From 1024px: two columns; the chat sits in a sticky right column and the Messages tab is hidden.
- Next step: the status or action card, step clock, rating, post, delivery and shipment panels, newest phase first. A creator's campaign offer is here while the order waits for acceptance, and under Details after.
- Details: the order fields (and the brief, for the creator). Timeline: `OrderTimeline`.
- OrderNotes: the message box grows with its messages up to 320px instead of always being 320px; the chat is rendered once.

**Files:** components/orders/OrderTabs.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, components/orders/OrderNotes.tsx, docs/v2/STATUS.md

**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a panel needs changing to fit a tab

**Acceptance:**
- At 360px the page opens on Next step with the action right under the summary; Messages opens the chat; switching tabs keeps a typed message.
- At 1440px the chat is on the right and stays in view while scrolling; there is no Messages tab.
- No horizontal scroll at 360px; tabs and buttons are at least 44px; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `O.1 Order page tabs — Next step, Messages, Timeline and Details tabs, chat column from 1024px`

**Out of scope:** read receipts, changes inside the panels, admin order pages.
