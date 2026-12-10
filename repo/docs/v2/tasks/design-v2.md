# Design v2: app pages

Goal of the phase: the brand and creator app pages, the app shell and the order tracker take the look of the approved brand v2 mockups. Every page keeps its existing Convex queries and mutations. Only the look, layout and copy change, plus one config list (V.9).

**Status: approved by the owner, 2026-12-10. Specs written; no task started.**

Decisions behind this phase (read once; each spec repeats what it needs):

- **Source of the look.** The owner's Claude Design canvas "JORA brand v2 mockups" (slug `7cd6af31-f73c-4d16-8667-ae04309dfb9e`). Each spec names its file, `project/<Name>.dc.html`: plain HTML with inline styles. Read it with the claude-artifacts tools (`read_file` with `path`). Never publish to the canvas. If the canvas can't be read, build from the spec text alone and list "mockup not compared" under Not verified. Names and numbers in the mockups (Fuchka Lab, Tasnim, ৳6,000) are examples only. Real data comes from the queries each spec names.
- **Out of scope for the phase:** the landing page (`Main.dc.html`), the Matched screen (`Matched.dc.html`), the creator profile form, the admin pages, the order page panels other than V.15's tracker, the stitch and dark mode.
- **Colour.** Token names stay; their values change in V.1. `primary` is navy `#24366B`, and `accent`, `accent-ink` and `accent-soft` take navy-family values, so no old terracotta use turns pink. New `live` `#C2185B` and `live-soft` `#F8E1EA` are used only for Live and the logo's record dot. New `field` `#7A778C` is for field and radio-card borders. New `thread` `#B3261E` is used only for the done order steps in V.15's tracker (owner's choice, 2026-12-10). The status tones in `brand.md` don't change.
- **Pink means Live.** Live is a pink pill with a dot that pulses (`live_period` reads "Live"). The pulse stops under `prefers-reduced-motion`. Nothing else is pink, except the record dot in the logo.
- **Buttons.** One navy (`primary`) button per view: the most urgent action. Other actions in the same view are `secondary` (white, `ink-soft` border).
- **Rows.** Every order and waiting item is a link: either the whole row with a chevron on the right, or the title as a link next to its action button. Both show a hover ground (`canvas`, only under `@media (hover: hover)`) and the navy focus ring.
- **Focus.** A 2px navy outline at a 2px offset, for keyboard focus only. Custom radio cards show it with `label:has(input:focus-visible)`.
- **Words.** Statuses are in sentence case. Dates read "11 Dec 2026" (`lib/formatDate.ts`, V.2). The owner chose the mockup's money wording, so "Held by JORA" and "JORA holds it" are allowed (V.0 adds them to `brand.md`). Every screen with an amount still shows `SIMULATED_PAYMENT_NOTE`. Creator earnings say "Paid to you, ready to withdraw" and "Still to come". The first part is paid after the report window, and the rest when the live period ends. Never write "when the brand confirms".
- **Shell.** The sidebar shows from 768px (`md`). Below that, a bottom bar has five tabs and no More menu. Brand: Home, Briefs, Campaigns, Creators, Profile. Creator: Home, Orders, Campaigns, Samples, Profile, with Earnings in the sidebar only. This replaces D.2's 1024px side menu and phone bar with More (`dashboard-01.md`). The admin bar is unchanged.
- **Creator home.** Open campaigns and the rank card come off the creator home, as mocked (owner, 2026-12-10). This replaces part of D.4 and the 10.13 rank card on the dashboard. The components stay in the repo, unused, until a cleanup task.
- **Not built:** "See payments" on the brand home. There is no payments page, so the link is left out.
- **Order.** V.0, then V.1 to V.3 in order. V.4 to V.15 can run in any order after V.3, except: V.5 after V.4 (shared lists), and V.7, V.8a, V.8b in that order (they share `CampaignForm.tsx`). One task per session.
- **Later, not in this phase:** `brand_v2.md` is still marked proposal and is not committed. Once these pages ship, `brand.md` needs a full rewrite to match the adopted brand v2 (logo files in `public/logo/` beyond the dot colour, typography, the landing hero). That needs its own spec.

---

## V.0 Docs for design v2

**Goal:** `brand.md` and `dashboard-01.md` describe the v2 app rules this phase builds.

**Reads:** this file's decisions; docs/v2/brand.md (Colour, Status tones, Logo, Payments are simulated); docs/v2/tasks/dashboard-01.md (the D.2 and D.4 sections only).

**Build:**
- brand.md Colour: new values for the existing tokens and new rows `live`, `live-soft`, `field` and `thread` with the roles above. Add rules for pink meaning only Live, the navy focus ring, one navy button per view, rows as links with a chevron, and dates like "11 Dec 2026".
- brand.md Logo: the record dot is `live` pink, and the icon square is navy. brand.md "Payments are simulated": allow "Held by JORA" and "JORA holds it". Still no escrow, safe, protected or guaranteed.
- dashboard-01.md: one line under D.2 and one under D.4 saying design-v2 V.3 and V.5 replace them.

**Files:** docs/v2/brand.md, docs/v2/tasks/dashboard-01.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a rule above conflicts with another section of brand.md.

**Acceptance:**
- brand.md lists every V.1 token with its hex and role, and the rules above.
- No line in brand.md still calls the record dot terracotta.

**STATUS line:** `V.0 Docs for design v2 — brand.md v2 tokens, Live and row rules, held wording; D.2/D.4 marked replaced`
**Out of scope:** the full brand_v2 rewrite, code.

---

## V.1 Colour tokens and the logo dot

**Goal:** the whole app shows the v2 palette, and the logo's record dot is pink.

**Reads:** this file's decisions; docs/v2/brand.md Colour (after V.0); app/globals.css; components/ui/Logo.tsx.

**Build:**
- globals.css `@theme`: canvas `#FAF8F5`, sand `#F3EFEA`, paper and card `#FFFFFF`, ink `#1B1A33`, ink-soft `#5B5870`, muted `#7A778C`, line `#E7E2DC`, primary `#24366B`, primary-soft `#E6EAF4`, accent `#24366B`, accent-ink `#24366B`, accent-soft `#E6EAF4`. Add live `#C2185B`, live-soft `#F8E1EA`, field `#7A778C` and thread `#B3261E`. Status tones stay the same. The shadow colours move from `rgb(37 41 37 / …)` to `rgb(27 26 51 / …)`.
- The focus ring uses `primary`, keeping its existing width and grow motion.
- Logo.tsx: dot `#C2185B` and the icon square night `#1B1A33`, with the phone outline in canvas `#FAF8F5`. Do the same in app/icon.svg, public/logo/jora-wordmark.svg, jora-wordmark-dark.svg and jora-icon.svg.

**Files:** app/globals.css, components/ui/Logo.tsx, app/icon.svg, public/logo/jora-wordmark.svg, public/logo/jora-wordmark-dark.svg, public/logo/jora-icon.svg, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a component hard-codes an old hex value (find it with grep), since fixing it means editing a file not listed here. `public/map/bangladesh.svg` belongs to the landing page and stays as it is.

**Acceptance:**
- `/brand` and `/creator` show a navy active nav and navy buttons, with no terracotta anywhere.
- The logo dot is pink in the header and the favicon, and the favicon's square is night `#1B1A33`, not navy.
- Tabbing shows a navy focus ring.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.1 Colour tokens and the logo dot — v2 values for the existing tokens, live/field/thread tokens, pink record dot`
**Out of scope:** dark mode, the landing hero font, renaming tokens.

---

## V.2 Live pill, dates and link rows

**Goal:** the shared pieces the pages need: a pulsing Live pill, one date format and a link row.

**Reads:** this file's decisions; components/ui/StatusChip.tsx, lib/orderStatus.ts, components/ui/Field.tsx, components/ui/Button.tsx; mockup `project/Dashboard.dc.html` (the `.jr-live` and `.db-wait` styles).

**Build:**
- lib/orderStatus.ts: add Tone `live`; `live_period` gets tone `live` and the label "Live". StatusChip: `live` tone with `live-soft` ground, `live` text and an 8px `live` dot that pulses. The pulse is a 2s ring keyframe in globals.css, off under reduced motion.
- lib/formatDate.ts (new): `formatDate(ms)` returns "11 Dec 2026" in Asia/Dhaka time. Take the month names from a fixed array, since `en-GB` can print "Sept".
- components/ui/RowLink.tsx (new): a Next `Link` row with a title, a sub-line, an optional status slot and a chevron (aria-hidden). At least 44px tall, `canvas` hover ground under `(hover: hover)`, navy focus ring.
- Field: `field` border colour. Button `secondary`: `ink-soft` border.

**Files:** lib/orderStatus.ts, components/ui/StatusChip.tsx, app/globals.css, lib/formatDate.ts, components/ui/RowLink.tsx, components/ui/Field.tsx, components/ui/Button.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** another file maps every `Tone` (typecheck shows it), since it must then change too.

**Acceptance:**
- A `live_period` order shows a pink "Live" pill with a pulsing dot. Under reduced motion the dot is still.
- `formatDate` of 11 September 2026 gives "11 Sep 2026".
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.2 Live pill, dates and link rows — live tone, formatDate, RowLink, field borders`
**Out of scope:** using RowLink or formatDate on pages (later tasks).

---

## V.3 App shell: sidebar and five-tab phone bar

**Goal:** brands and creators get the mockup's sidebar from 768px and a five-tab bottom bar below that.

**Reads:** this file's decisions (Shell); components/dashboard/DashboardNav.tsx, DashboardShell.tsx, NotificationBell.tsx; app/brand/profile/page.tsx, app/creator/profile/page.tsx; mockup `project/Dashboard.dc.html` (`aside.db-side`, `nav.db-tabs`) and `project/Creator.dc.html`.

**Build:**
- Sidebar (white, `line` right border, 220px): logo, the role's links with icons (active: `primary-soft` ground, navy text, `aria-current="page"`), then the account name and Sign out at the bottom.
- Phone bar below 768px: sticky at the bottom, white with a `line` top border. Five tabs with an icon over the label, each at least 44px; the active tab is navy. Brand: Home, Briefs, Campaigns, Creators (`/creators`), Profile. Creator: Home, Orders, Campaigns, Samples, Profile. No More menu for these roles; admin keeps its current bar.
- Creator Earnings shows in the sidebar only.
- NotificationBell: the unread badge is a navy circle with white text.
- Both profile pages show a Sign out button below 768px, since the phone bar has none.

**Files:** components/dashboard/DashboardNav.tsx, components/dashboard/DashboardShell.tsx, components/dashboard/NotificationBell.tsx, app/brand/profile/page.tsx, app/creator/profile/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the admin bar depends on the More menu code in a way that can't stay as it is.

**Acceptance:**
- At 1280px a brand sees the sidebar with five links. At 360px the brand sees five tabs and no More.
- A creator at 360px sees Home, Orders, Campaigns, Samples, Profile; Earnings is in the sidebar at 1280px.
- Sign out is reachable on both profile pages at 360px.
- Usable at 360px with no horizontal scroll; tabs at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.3 App shell — sidebar from 768px, five-tab phone bar without More, navy bell badge, Sign out on Profile`
**Out of scope:** admin navigation, page content.

---

## V.4 Brand home

**Goal:** `/brand` matches the mockup: what needs the brand, its money, and what it is waiting on.

**Reads:** this file's decisions; app/brand/page.tsx; components/dashboard/NeedsYouList.tsx, WaitingList.tsx, NextStepCard.tsx; components/ui/RowLink.tsx and lib/formatDate.ts (V.2); mockup `project/Dashboard.dc.html`.

**Build:**
- The heading is "N orders need you" (or "1 order needs you"), with the line "The ones with the least time come first." under it. Keep the existing empty state when there are none.
- NeedsYouList rows: time left in `pending` colour, the title as a link to the order, "@handle · ৳amount", the status line and the action button. Only the first row's action is `primary`; the rest are `secondary`. Then `SIMULATED_PAYMENT_NOTE`.
- "Your money" card: "Held now" and "Paid out" from `dashboard.brandHome`, and the line "Held by JORA until each post is up." There is no "See payments" link.
- WaitingList ("Waiting on creators"): RowLink rows with the status pill (Live where it applies) and the next-payment or time-left text.
- At 768px and wider, two columns as in the mockup. Below that, one column. Keep SetupSteps and the rate card for the states the mockup does not show.

**Files:** app/brand/page.tsx, components/dashboard/NeedsYouList.tsx, components/dashboard/WaitingList.tsx, components/dashboard/NextStepCard.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** `brandHome` lacks a held or paid-out total, or a field a row needs.

**Acceptance:**
- With seeded orders (7.1b) the needs-you rows are sorted by time left, and only one navy button shows.
- A `live_period` order in Waiting shows the pink Live pill.
- Every row and title opens its order.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.4 Brand home — needs-you rows with one primary action, Your money card, waiting rows as links`
**Out of scope:** a payments page, backend changes.

---

## V.5 Creator home

**Goal:** `/creator` matches the mockup: what needs the creator, earnings, and what the creator is waiting on.

**Reads:** this file's decisions (Creator home, Words); app/creator/page.tsx; components/creator/HomeEarnings.tsx; NeedsYouList and WaitingList as left by V.4; mockup `project/Creator.dc.html`.

**Build:**
- The heading is "N orders need you", with the most urgent due time under it ("Due in 18 hours."). The rows are as in V.4, then `SIMULATED_PAYMENT_NOTE`.
- HomeEarnings ("Your earnings"): "Paid to you" and "Still to come" from `earnings.getMine`, and a next-payment line naming the amount, the brand and the date with its reason. Use "when your post's live period ends" for the final part, or "after the report window" for the first part. Add a "See earnings" link.
- "Waiting on brands": RowLink rows, as in V.4.
- Remove OpenCampaigns and the rank card from this page (the files stay). Keep SetupSteps for incomplete profiles.

**Files:** app/creator/page.tsx, components/creator/HomeEarnings.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** `earnings.getMine` has no per-order date to build the next-payment line.

**Acceptance:**
- The page has no Open campaigns list and no rank card.
- The earnings card never says "when the brand confirms".
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.5 Creator home — needs-you rows, earnings card with next payment, waiting rows; campaigns and rank off home`
**Out of scope:** deleting OpenCampaigns or the rank component.

---

## V.6 Briefs list

**Goal:** `/brand/briefs` lists each brief's orders as in the mockup.

**Reads:** this file's decisions; app/brand/briefs/page.tsx; components/ui/RowLink.tsx, lib/formatDate.ts; mockup `project/Briefs.dc.html`.

**Build:**
- Heading "Briefs" with a "New brief" button (`secondary` if the page has a row action, else `primary`).
- One card row per order (from `orders.listForBrief`): the title as a link, "Due 16 Dec 2026" or "Posted 6 Dec 2026", the status pill, "@handle · ৳amount" and that order's action. Only the first action on the page is `primary`.
- `SIMULATED_PAYMENT_NOTE` at the end. Keep the existing empty state and the "Rate <creator>" link (7.5c).

**Files:** app/brand/briefs/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a row needs a field that `listForBrief` doesn't return.

**Acceptance:**
- Dates read like "16 Dec 2026", and a live order shows the Live pill.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.6 Briefs list — order rows with dates, pills and one primary action`
**Out of scope:** the new-brief form (BriefForm).

---

## V.7 Campaigns list

**Goal:** `/brand/campaigns` shows each campaign as in the mockup.

**Reads:** this file's decisions; app/brand/campaigns/page.tsx; components/brand/CampaignTabs.tsx; components/brand/CampaignForm.tsx (the list part); lib/formatDate.ts; mockup `project/Campaigns.dc.html`.

**Build:**
- Heading "Campaigns", the line "Open a brief to many creators and hire the ones you like." and a `primary` "New campaign" button. It keeps opening the existing form until V.8a.
- Each campaign card: the title as a link, "Platform · pay model · Apply by 20 Dec 2026", the status pill ("Open for applications" in sentence case), "N of M creators applied" and a `secondary` "See applications".
- Closed campaigns go in a "Past campaigns" section. When there are none, show "Past campaigns show here once they close."

**Files:** app/brand/campaigns/page.tsx, components/brand/CampaignTabs.tsx, components/brand/CampaignForm.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the applied count is not returned by `campaigns.listMine`.

**Acceptance:**
- An open campaign shows "N of M creators applied", and its link opens its applicants.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.7 Campaigns list — campaign cards with apply count, past campaigns section`
**Out of scope:** the form fields (V.8b), applicant cards.

---

## V.8a New campaign page

**Goal:** the campaign form opens on its own page, `/brand/campaigns/new`.

**Reads:** this file's decisions; app/brand/campaigns/page.tsx; app/brand/briefs/new/page.tsx as the pattern; components/brand/CampaignForm.tsx.

**Build:**
- app/brand/campaigns/new/page.tsx: brand role check like the briefs/new page. DashboardShell with a "Campaigns" back link, heading "New campaign" and the line "Creators apply, and you hire the ones you like.", then the form.
- On create, go to `/brand/campaigns`; Cancel goes back there too. The list page's "New campaign" links here and no longer shows the form inline.

**Files:** app/brand/campaigns/new/page.tsx, app/brand/campaigns/page.tsx, components/brand/CampaignForm.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** splitting the form from the list passes 300 changed lines.

**Acceptance:**
- "New campaign" opens `/brand/campaigns/new`. Creating a campaign returns to the list, where the new campaign shows.
- A creator who opens `/brand/campaigns/new` is redirected as on the other brand pages.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.8a New campaign page — form on /brand/campaigns/new with back link and cancel`
**Out of scope:** the new field controls (V.8b).

---

## V.8b New campaign form controls

**Goal:** the campaign form has the mockup's stepper and radio cards.

**Reads:** this file's decisions (Focus); components/brand/CampaignForm.tsx; mockup `project/NewCampaign.dc.html`.

**Build:**
- Sections "What it is" (brief, title, platforms), "Who can apply" (creators, apply-by date) and "How creators are paid" (pay model, price).
- Creators: a − / + stepper, 44px buttons with `aria-label`s, and the count in an `aria-live` region. Bounds come from `CAMPAIGN_MIN_SLOTS` and `CAMPAIGN_MAX_SLOTS`, and a button is disabled at its bound. Under it: "From 3 to 20. You can hire any of them." with the numbers taken from the config.
- Platforms and pay model: radio cards (`field` border; selected: navy border and `primary-soft` ground). Focus shows with `label:has(input:focus-visible)`. Facebook stays disabled with "Coming soon" if it is today.
- One `primary` "Create campaign" and a `secondary` Cancel, then `SIMULATED_PAYMENT_NOTE`.

**Files:** components/brand/CampaignForm.tsx, app/globals.css, docs/v2/STATUS.md
**Data:** none · **Config:** `CAMPAIGN_MIN_SLOTS`, `CAMPAIGN_MAX_SLOTS` (existing) · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a pay-model field in the form has no place in the mockup.

**Acceptance:**
- The stepper stops at 3 and 20, and the keyboard reaches both buttons.
- Tabbing onto a radio card shows the navy ring around the card.
- Validation errors still show as before.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.8b New campaign form controls — slot stepper, platform and pay-model radio cards with focus rings`
**Out of scope:** changing campaign rules or validation.

---

## V.9 Find creators

**Goal:** `/creators` has the mockup's filters with price chips, and its cards.

**Reads:** this file's decisions; app/creators/page.tsx; components/directory/DirectoryFilters.tsx, DirectoryFrame.tsx; convex/lib/config.ts (price limits); mockup `project/FindCreators.dc.html`.

**Build:**
- convex/lib/config.ts: `PRICE_FILTER_BANDS`, a list of `{ label, min?, max? }`: up to ৳2,000, ৳2,000–5,000 and ৳5,000+.
- DirectoryFilters: search by name, then Category, Platform and Followers selects. "Price per video" becomes chips: Any plus one per band. Chips are radio-like with `aria-pressed` or real radios, and set the existing `minPrice`/`maxPrice` URL params. The typed price fields go.
- Cards: avatar, @handle, categories, rank or "New", "৳N per video" and "Platform · N followers", with the whole card a link. Keep TrackRecord and the M.2 hover rise.
- Heading "Find creators" and the line "For your next brief or campaign."

**Files:** convex/lib/config.ts, components/directory/DirectoryFilters.tsx, components/directory/DirectoryFrame.tsx, app/creators/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** `PRICE_FILTER_BANDS` (new) · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** an existing link with typed `minPrice`/`maxPrice` values must keep working beyond matching a band.

**Acceptance:**
- Choosing "৳2,000–5,000" puts `minPrice=2000&maxPrice=5000` in the URL and filters the list. "Any" clears both.
- The page works signed out (public) and in the brand shell.
- Usable at 360px with no horizontal scroll; chips at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.9 Find creators — price chips from PRICE_FILTER_BANDS, restyled filters and cards`
**Out of scope:** new filters or a new query.

---

## V.10 Brand profile

**Goal:** `/brand/profile` has the mockup's three sections and one Save.

**Reads:** this file's decisions; components/brand/BrandProfileForm.tsx; mockup `project/BrandProfile.dc.html`.

**Build:**
- Heading "Your brand profile" and the line "Tell creators who you are and what you sell."
- Section "Logo": the logo or an initial, a `secondary` "Upload logo" button and the helper "JPG, PNG or WebP, up to 1 MB. Creators on your orders see it." Take the size from config, as today.
- Section "About": business name, what you sell, and the private email and phone as today. Section "Social links": "Add at least one, so creators can check you out." with the four links.
- One `primary` "Save changes". Keep the M.5 save feedback.

**Files:** components/brand/BrandProfileForm.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** existing logo limits · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a field in the form has no section in the mockup.

**Acceptance:**
- Save, reload, values persist, and the logo upload still works.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.10 Brand profile — Logo, About and Social links sections, one Save`
**Out of scope:** EmailSettings, DeleteProfile.

---

## V.11 Creator orders

**Goal:** `/creator/orders` shows open orders and past orders as in the mockup.

**Reads:** this file's decisions; app/creator/orders/page.tsx; components/creator/IncomingOrderList.tsx; components/ui/RowLink.tsx, lib/formatDate.ts; mockup `project/CreatorOrders.dc.html`.

**Build:**
- Heading "Orders" and the line "Open an order to see the brief, chat with the brand and add your post."
- Open order cards: the title as a link, "Brand · ৳amount · Post by 11 Dec 2026" (or "Posted 6 Dec 2026"), the status pill and the order's action. Only the first action is `primary`.
- Section "Past orders" for closed statuses, showing the date and a status such as "Cancelled by the brand". Then `SIMULATED_PAYMENT_NOTE`.

**Files:** app/creator/orders/page.tsx, components/creator/IncomingOrderList.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** `orders.listForCreator` does not return closed orders.

**Acceptance:**
- Closed orders show under "Past orders" only.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.11 Creator orders — open order cards with one primary action, past orders section`
**Out of scope:** the order page.

---

## V.12 Creator campaigns

**Goal:** `/creator/campaigns` shows open campaigns and the creator's applications as in the mockup.

**Reads:** this file's decisions; app/creator/campaigns/page.tsx; lib/formatDate.ts; mockup `project/CreatorCampaigns.dc.html`.

**Build:**
- Heading "Campaigns" and the line "Apply to open campaigns. The brand picks who to hire."
- "Open campaigns": the title, "Brand · Platform · ৳price + bonus · Apply by 20 Dec 2026", a "N places left" pill and Apply. Only the first Apply is `primary`. Keep the apply form and the keep-it-up terms as they are.
- "Your applications": the title, a pill (Accepted as done, Not picked as stopped, Waiting as attention), "Brand · Applied 2 Dec 2026" and the pitch as a quote. Keep withdraw.

**Files:** app/creator/campaigns/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** places left can't be worked out from `applications.listOpen`.

**Acceptance:**
- Apply and withdraw still work, and each application shows its status in sentence case.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.12 Creator campaigns — open campaign rows with places left, application cards with pitch`
**Out of scope:** campaign rules, OpenCampaigns.tsx.

---

## V.13 Creator earnings

**Goal:** `/creator/earnings` shows what is ready to withdraw, what is still to come and the payout number, as in the mockup.

**Reads:** this file's decisions (Words); components/creator/EarningsView.tsx; lib/formatDate.ts; mockup `project/CreatorEarnings.dc.html`.

**Build:**
- Card "Paid to you, ready to withdraw": the wallet balance, a `primary` "Withdraw ৳N" and the line "To your bKash number. You can withdraw from ৳1,000." Use the saved service name and `WITHDRAW_MIN_TAKA`. Keep the W.3 requested, paid and rejected rows.
- "Still to come": the total, then one row per order with its amount, brand and when it pays. Use "19 Dec 2026, when the live period ends" for the final part, or "In two parts, after you post and the live period ends" before posting. Never "when the brand confirms".
- "Payout number": service as radio cards (bKash, Nagad, Rocket) with `label:has` focus, the number field with "Only the JORA team can see this.", and a `secondary` "Save number". Then `SIMULATED_PAYMENT_NOTE`.

**Files:** components/creator/EarningsView.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** `WITHDRAW_MIN_TAKA` (existing) · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** `earnings.getMine` lacks what a "Still to come" row needs.

**Acceptance:**
- Withdraw, the request rows and saving the number all work as before.
- No text on the page says "confirm".
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.13 Creator earnings — ready to withdraw card, still to come rows, payout radio cards`
**Out of scope:** wallet rules.

---

## V.14 Creator samples

**Goal:** `/creator/samples` matches the mockup.

**Reads:** this file's decisions; app/creator/samples/page.tsx; components/creator/SampleList.tsx, SampleUploader.tsx; mockup `project/CreatorSamples.dc.html`.

**Build:**
- Heading "Samples" and the line "N of M samples. Brands only see the ones we approve." (M from config).
- Upload card: "Add a sample video", the limits line from config ("MP4 or MOV, up to 90 seconds and 100 MB. Compress large files first so they upload faster.") and a `primary` "Choose a video". Keep the progress bar.
- Sample grid: the video, the title and a pill (Approved as done, In review as attention). "Processing…" shows while confirming. Keep delete.

**Files:** app/creator/samples/page.tsx, components/creator/SampleList.tsx, components/creator/SampleUploader.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** existing sample limits · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a limit in the copy is not in config.

**Acceptance:**
- Upload, playback and delete still work.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.14 Creator samples — count line, upload card, sample grid with review pills`
**Out of scope:** sample review rules.

---

## V.15 Order tracker

**Goal:** `post_on_page` orders show the mockup's "Where it's got to" tracker and money row on the Next step tab.

**Reads:** this file's decisions (Colour, Words); components/orders/OrderTabs.tsx; components/orders/OrderTimeline.tsx (how `orders.getTimeline` is read); lib/formatDate.ts; mockup `project/Order.dc.html`.

**Build:**
- components/orders/OrderProgress.tsx (new): a list of steps (Hired, Draft approved, Posted, First part paid, The rest) built from `getTimeline` events and ledger totals. Each step has a label, a dated note and an amount for the payment steps. Done order steps have a `thread` knot. Paid steps are `success` green. Steps still to come have a white knot, a `field` ring, `ink-soft` text and the text "Coming up". The Posted step shows the Live pill while `live_period`. Every step has a text label, so colour is never the only sign.
- Money row: "Order total", "Paid to <creator>" (green) and "Still held". Then the line "The rest is paid on 19 Dec 2026, when the live period ends. If the post comes down early, you get back what is still held." with the real date.
- OrderTabs shows OrderProgress at the top of Next step for `post_on_page` orders only.

**Files:** components/orders/OrderProgress.tsx, components/orders/OrderTabs.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** OrderTabs doesn't have the order type and id, or the timeline lacks the paid amounts.

**Acceptance:**
- A seeded `live_period` order shows three done order steps, a paid first part with its amount, and "The rest" as coming up.
- Campaign and `deliver_to_brand` orders show no tracker.
- Usable at 360px with no horizontal scroll.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `V.15 Order tracker — OrderProgress steps and money row on Next step for post_on_page orders`
**Out of scope:** the order page header, other panels, the action buttons.
