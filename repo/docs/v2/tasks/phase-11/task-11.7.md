## 11.7 Orders list, order page, accept and decline

**Goal:** on the Orders tab a creator sees incoming and active orders, opens one to read the brief, timeline and money, and accepts or declines it before the accept window closes.

**Depends on:** 11.4

**Reads:** task-11.0.md (phase decisions); tech-stack.md section 7 (states and who moves them; read only); convex/orders.ts (`listForCreator`, `getMine`, `getTimeline`, `accept`, `decline`; read only); convex/lib/config.ts (`ACCEPT_WINDOW_HOURS`); apps/web/components/creator/IncomingOrderList.tsx and CreatorOrderView.tsx (models for wording, status labels and the order of sections; do not edit)

**Build:**
- `lib/orderText.ts`: the status labels and the "what happens next" line for each order state, with the same wording as the web. If the web keeps them in a file that has no web-only imports, stop and ask whether to move it to `packages/backend` instead of copying.
- `app/(creator)/orders/index.tsx`:
  - The list from `listForCreator`, grouped into "Needs your answer", "In progress" and "Finished".
  - Each row shows the brand, the product, the price in taka and the status. "Needs your answer" rows count down the time left to accept.
  - Pull to refresh.
- `app/(creator)/orders/[orderId].tsx`:
  - The brief (product, what to post, deadlines), the brand, the price and the creator's share from `getMine`.
  - The timeline from `getTimeline`.
  - Accept and Decline while the order can be accepted. Decline asks for confirmation in an action sheet. Errors from Convex are shown in plain words.
  - Sections for later steps (shipping, draft, post) show a placeholder until 11.8.
- Orders tab badge: the number of orders that need an answer.

**Files:** apps/mobile/app/(creator)/orders/index.tsx, apps/mobile/app/(creator)/orders/[orderId].tsx, apps/mobile/app/(creator)/_layout.tsx, apps/mobile/lib/orderText.ts, apps/mobile/components/OrderRow.tsx, apps/mobile/components/Timeline.tsx, apps/mobile/components/Money.tsx, docs/v2/STATUS.md
**Data:** none (existing functions only) · **Config:** `ACCEPT_WINDOW_HOURS` (display only)
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a creator who has a paid order waiting (the user makes one from a brand account on the website)
**Stop and ask if:** accepting needs data the app does not have yet, such as a required profile field or a connected account for campaign orders. Show the server's message and ask before building that flow.

**Acceptance:**
- A paid order made on the website shows under "Needs your answer" with a countdown, within a few seconds and without a refresh.
- Accept moves it to "In progress", and the website order page shows it accepted. Decline does the same with declined.
- A campaign order shows its pay model and terms text, read only.
- Mobile checks from task-11.0.md pass.

**STATUS line:** `11.7 Orders in the app — grouped list with countdown, order page with brief, timeline and money, accept and decline`
**Out of scope:** shipping, drafts and posting (11.8), messages, disputes, campaign applications.
