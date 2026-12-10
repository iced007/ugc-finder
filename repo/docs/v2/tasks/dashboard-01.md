# Dashboards: brand and creator home

Design: the "JORA dashboards" canvas, https://claude.ai/artifact/FGdzhXhdauNhEo4VFM8uo8, page "Chosen home" (boards `Home-Desktop`, `Home-Phone`, `Home-Creator-Desktop`, `Home-Creator-Phone` and the four `-Empty` boards). The "First ideas" page is history only. If a board cannot be opened, ask the user for a screenshot. Run D.1, then D.2, then D.3, then D.4, one per session.

Decisions (2026-12-03):
- The home page answers "what needs me now". From 1024px it is a list (design A); below 1024px the most urgent order is a large green card and the rest follow (design C).
- Campaigns: the creator home shows campaign offers among the orders that need them, plus a short list of open campaigns. Both menus get a Campaigns link. The brand home does not show campaign applicants.
- The boards do not show campaigns. Where this file and the boards differ, follow this file.
- Brands have no order list page yet, so the brand menu has no Orders link.
- Sample amounts and names on the boards are made up. The code shows real data and `SIMULATED_PAYMENT_NOTE` wherever an amount appears.
- Before D.2, the owner commits the Phase 7 work in `components/dashboard/DashboardShell.tsx`.
- If Flow 01 (F.1 to F.5) has changed which statuses wait on whom, follow the current state machine, not the examples here.

## D.1 Home data: what needs you

**Goal:** one query per role returns the caller's orders split into "needs you" (sorted by time left) and "waiting", plus what the empty state needs.

**Reads:** tech-stack.md sections 5 (orders, posts, briefs, sampleVideos) and 7; convex/orders.ts (`listForCreator` as the model for the role check and joins), convex/lib/config.ts

**Build:**
- convex/lib/orderTurn.ts: for each order status, whose turn it is (`brand`, `creator` or `none`), the button label ("Pay now", "Add tracking", "Review draft", "Check post", "Accept or decline", "Confirm parcel", "Upload draft", "See changes", "Add post link"), the stage (0 Start to 4 Done) and which deadline applies: `acceptDeadline`, `deliveryDeadline`, `autoApproveAt` or the post's `liveUntil`. Take whose turn from the actor column in tech-stack.md section 7.
- convex/dashboard.ts: `brandHome` and `creatorHome` queries, `null` for a signed-out or wrong-role caller. Each returns `needsYou` (deadline soonest first, no deadline last), `waiting` (other open orders, newest first), `finished` count, and `setup` flags (profile saved, has a brief or a sample, creator approved). `brandHome` adds `toRate`: the newest finished order the brand has not rated. A campaign order (`payModel` set) carries `isCampaign: true`, and its accept step reads "See offer".
- Each item has order id, item title, other party's display name, price, status, deadline, button label and stage. No user IDs or storage keys.
- If orders has no index by brand, add `by_brand` to convex/schema.ts.

**Files:** convex/lib/orderTurn.ts, convex/dashboard.ts, convex/dashboard.test.ts, convex/schema.ts, docs/v2/STATUS.md

**Data:** reads orders, posts, briefs, sampleVideos, ratings, creatorProfiles, brandProfiles; may add `orders.by_brand` (tech-stack.md section 5)
**Config:** none added; deadlines already come from `ACCEPT_WINDOW_HOURS`, `AUTO_APPROVE_DAYS` and `STAY_UP_DAYS` through the stored fields
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running if the schema changes
**Stop and ask if:** a status has no clear owner in section 7, or the schema needs more than `by_brand`

**Acceptance:**
- Tests: a brand with a `draft_submitted` order and an `awaiting_payment` order gets both in `needsYou`, soonest deadline first; an order in `in_progress` is in `waiting`.
- Tests: a creator's campaign order waiting for acceptance is in `needsYou` with `isCampaign` and "See offer"; a brand calling `creatorHome` gets `null`.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `D.1 Home data — orderTurn map, brandHome/creatorHome with needs-you, waiting, setup and toRate, tests`

**Out of scope:** UI, notifications, campaign applicants for brands, money totals.

## D.2 Dashboard shell: side menu and phone bar

> Replaced: design-v2 V.3 (`docs/v2/tasks/design-v2.md`) replaces this shell.

**Goal:** dashboards have a side menu from 1024px and a bottom bar on phones, with Campaigns in both roles' menus.

**Reads:** brand.md "Colour", "Typography" and "Shape, spacing and depth"; components/dashboard/DashboardShell.tsx, components/dashboard/NotificationBell.tsx; boards `Home-Desktop` and `Home-Phone`

**Build:**
- components/dashboard/DashboardNav.tsx: links with a line icon each, active state from the path (`primary-soft` ground, `primary` text).
  - Brand: Home, Briefs, Campaigns, Find creators, Profile.
  - Creator: Home, Orders, Campaigns, Samples, Earnings, Profile.
- From 1024px: a white side menu 224px wide with a `line` border, the logo and account label at the top, the business or display name and Sign out at the bottom.
- Below 1024px: the top bar keeps the logo, account label and bell. A fixed bottom bar shows four links and "More"; More opens a panel with the rest and Sign out. Brand bar: Home, Briefs, Campaigns, Creators. Creator bar: Home, Orders, Campaigns, Earnings. The page leaves room so the bar covers nothing.
- DashboardShell.tsx uses DashboardNav and keeps `EmailWarning`, `ProfileBadge` on the Profile link and `NotificationBell` (top right on every size).

**Files:** components/dashboard/DashboardNav.tsx, components/dashboard/DashboardShell.tsx, docs/v2/STATUS.md

**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** commit the Phase 7 changes to DashboardShell.tsx first
**Stop and ask if:** a page under app/brand or app/creator breaks with the new width

**Acceptance:**
- At 1440px the side menu shows; at 360px the bottom bar shows, with no horizontal scroll and nothing hidden under it.
- More opens and closes with the keyboard and Escape; every link and button is at least 44px.
- The active link is marked on every dashboard page; the bell still opens.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `D.2 Dashboard shell — side menu from 1024px, phone bar with More, Campaigns link for both roles`

**Out of scope:** home page content, a brand orders list page, admin pages.

## D.3 Brand home

**Goal:** the brand home shows what needs the brand first, with the large next-step card on phones.

**Reads:** brand.md "Colour", "Typography", "Voice", "Shape, spacing and depth" and "Payments are simulated"; app/brand/page.tsx, lib/orderStatus.ts, components/ui/Button.tsx, components/ui/StatusChip.tsx, components/ui/Money.tsx; boards `Home-Desktop`, `Home-Phone`, `Home-Brand-Desktop-Empty`, `Home-Brand-Phone-Empty`

**Build:**
- lib/dueText.ts: plain time-left text from a deadline ("2 days left", "18 hours left", "Due today"), Dhaka time.
- components/dashboard/NeedsYouList.tsx: rows with time left, item, other party, price, `StatusChip` and one button linking to the order. Only the first button is primary.
- components/dashboard/NextStepCard.tsx: the green card for the first item below 1024px, with the five-stage bar and a white button.
- components/dashboard/WaitingList.tsx: links with item, other party, status and time left; the stage bar below 1024px.
- components/dashboard/SetupSteps.tsx: three steps from `setup` (Complete your profile, Write your first brief, Choose a creator). The next step has the primary button.
- app/brand/page.tsx: heading "<n> orders need you"; desktop has NeedsYouList beside a column with WaitingList ("Waiting on creators") and a "Rate <creator>" card from `toRate`; phone stacks NextStepCard, the rest of NeedsYouList, WaitingList, then the rate card. No orders: SetupSteps. `SIMULATED_PAYMENT_NOTE` under the list. This replaces ProfileStatusCard and StatCard on this page; do not delete those files.

**Files:** lib/dueText.ts, components/dashboard/NeedsYouList.tsx, components/dashboard/NextStepCard.tsx, components/dashboard/WaitingList.tsx, components/dashboard/SetupSteps.tsx, app/brand/page.tsx, docs/v2/STATUS.md

**Data:** reads `dashboard.brandHome`
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** the work passes 300 changed lines

**Acceptance:**
- Signed in as a brand with seed orders (`seed:run`): the order with the least time left is first, at 1440px and 360px.
- A brand with no orders sees the three setup steps; one with a finished unrated order sees the rate card.
- No horizontal scroll at 360px; tap targets at least 44px; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `D.3 Brand home — needs-you list, next-step card on phones, waiting list, rate card, setup steps`

**Out of scope:** campaign applicants, a brand orders list page, charts.

## D.4 Creator home with campaigns

> Replaced: design-v2 V.5 (`docs/v2/tasks/design-v2.md`) replaces this page.

**Goal:** the creator home shows orders and campaign offers that need the creator, earnings and a few open campaigns.

**Reads:** brand.md "Voice" and "Payments are simulated"; app/creator/page.tsx, convex/applications.ts (`listOpen` arguments and return only), convex/earnings.ts (`getMine` return only), the D.3 components; boards `Home-Creator-Desktop`, `Home-Creator-Phone` and the creator `-Empty` boards

**Build:**
- app/creator/page.tsx: the D.3 layout with `creatorHome`. A campaign offer shows a "Campaign" chip and "See offer". The waiting list is titled "Waiting on brands".
- components/creator/HomeEarnings.tsx: "Paid to you" and "Still to come" from `earnings.getMine`, a "See earnings" link and `SIMULATED_PAYMENT_NOTE`.
- components/creator/OpenCampaigns.tsx: up to three open campaigns from `applications.listOpen` (brand, what they need, pay model) and a "See all campaigns" link to `/creator/campaigns`. Hidden when there are none.
- Desktop side column: HomeEarnings, OpenCampaigns, WaitingList. Phone: NextStepCard, NeedsYouList, WaitingList, HomeEarnings, OpenCampaigns.
- No orders: SetupSteps (Complete your profile, Add a sample video, Wait for review), then OpenCampaigns.

**Files:** app/creator/page.tsx, components/creator/HomeEarnings.tsx, components/creator/OpenCampaigns.tsx, docs/v2/STATUS.md

**Data:** reads `dashboard.creatorHome`, `earnings.getMine`, `applications.listOpen`
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** `listOpen` needs new arguments to return only three, or the D.3 components need changes

**Acceptance:**
- Signed in as a creator with a campaign offer: it is in the needs-you list with the Campaign chip, and See offer opens the order page with the offer.
- Open campaigns show up to three and link to `/creator/campaigns`; a new creator sees the setup steps.
- No horizontal scroll at 360px; tap targets at least 44px; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `D.4 Creator home with campaigns — needs-you list with campaign offers, earnings, open campaigns, setup steps`

**Out of scope:** applying from the home page, the wallet (10.10), ranks.
