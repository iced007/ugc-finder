# Styling specs 01: new visual identity, screen by screen

Superseded by `brand-jora.md` (`docs/v2/tasks/brand-jora.md`). Do not start these tasks.

Replaces the look from commit c72fa9d (olive ink on beige, pink stickers, Anek Bangla). Goal: a plain, professional marketplace look that shows the real product (the held-money order flow) and says what is sold: **a post on a creator's own page that goes live and stays up** (mission.md, "The product").

Decisions behind these specs:

- **Tokens keep their names.** `canvas`, `paper`, `ink`, `ink-soft`, `line`, `accent`, `accent-ink`, `accent-soft`, `success-soft`, `pending`, `pending-soft`, `danger`, `danger-soft` stay, with new values, so existing classes keep working between tasks. New tokens are added, none renamed.
- **Palette (card-pastels):** canvas `#f7f7f5`, paper `#ebebe8`, card `#ffffff` (new), ink `#0b0b0b`, ink-soft `#5c5c57`, line `#dcdcd7`, accent `#d0106f`, accent-ink `#a10c56`, accent-soft `#fbe1ee`. Order states: pending (held) `#8a4b08` / `#f6e7c8`; live `#0f7a3d` / success-soft `#dcf1e3` (live is new); danger (refunded) `#b42318` / `#fbe0dc`. No violet anywhere.
- **Type:** Manrope (headings 500 with tight tracking, text 400, buttons and labels 500) with JetBrains Mono for taka amounts, order IDs and timers. Bangla falls through to Hind Siliguri in the same stack. Anek Bangla and every `font-stretch` are removed.
- **Shape and motion:** soft radius (controls 10px, cards 16px). Buttons step up 1px on hover and press on click; a linked card lifts 2px; nothing fades in on scroll; reduced motion rests everything.
- **Primitives first.** `components/ui/` gets `Button`, `Card`, `StatusChip`, `Field` and `Money` in S.1. Every later task, and every new screen in Phases 4 to 7, uses them instead of long class strings.
- **No logic changes.** These tasks change markup and classes only: no Convex functions, queries, validation or routing. A task that seems to need one stops and asks.
- **Numbers come from config.** Landing copy that shows a price or fee reads `PRICE_MIN_TAKA` and `PLATFORM_FEE_PERCENT` from `convex/lib/config.ts`. The live-period days and upfront percent do not exist in config yet (task 4.3), so copy says "after the post has stayed up" with no number.
- **Landing checks** use the taste-skill scripts (plugin `taste-skill` 2.5.1, `scripts/` and `assets/layout/`) against `npm run dev` at `http://localhost:3000/`. Their working folder `.taste-skill/` and `shots/` are gitignored in S.2a.

Do the tasks in order, one per session. S.1 must come first; the rest only depend on S.1 and may be interleaved with Phase 4. The first task done adds a `## Styling 01` section to `docs/v2/STATUS.md`, after "Phase 3", with one unticked line per task below. Each task ticks its own line.

## S.1 Tokens, fonts and UI primitives

**Goal:** the new palette and fonts show on every page, and five shared primitives exist.

**Reads:** this file's decisions, app/globals.css, app/layout.tsx, components/dashboard/StatCard.tsx (as a usage example only)

**Build:**
- `app/globals.css`: new values for the existing tokens and the new `card` and `live` tokens (decisions above). Add `--radius-control: 10px` and `--radius-card: 16px`. Base: body `canvas`, text `ink`, headings Manrope 500, `letter-spacing: -0.03em`, `line-height: 1.08`; drop `font-stretch`. Keep `animate-sticker` (S.2a removes it) and the reduced-motion block.
- `app/layout.tsx`: load `Manrope` (latin), `JetBrains_Mono` (latin) and `Hind_Siliguri` (bengali, 400/500/600) with `next/font/google`; remove `Anek_Bangla`. `--font-sans` and `--font-display` are Manrope then Hind Siliguri; `--font-mono` is JetBrains Mono. Description: "Hire Bangladeshi creators to post your product on their own page. The platform holds your money until the post is live." Add `other: { "page-type": "software", "site-kind": "software" }` to metadata.
- `components/ui/Button.tsx`: `variant` `primary` (ink fill, canvas text) or `secondary` (ink outline); renders `next/link` when `href` is given, else `<button>`; `min-h-11`, `rounded-(--radius-control)`, hover `-translate-y-px`, active `translate-y-0 scale-[0.98]`, disabled state.
- `components/ui/Card.tsx`: white card, `line` border, `rounded-(--radius-card)`; with `href` it is a link that lifts 2px on hover.
- `components/ui/StatusChip.tsx`: `tone` `held` | `live` | `released` | `refunded` | `neutral` and children text; small rounded label with the matching soft ground and strong text. No status-to-label mapping here.
- `components/ui/Field.tsx`: visible label, optional hint, error text under the field with `aria-describedby`; export `inputClass` for inputs, selects and textareas (min-h-11, `line` border, accent focus ring).
- `components/ui/Money.tsx`: `<Money amount={n} />` prints `৳` plus `Intl.NumberFormat("en-BD")` in the mono font with `tabular-nums`.

**Files:** app/globals.css, app/layout.tsx, components/ui/Button.tsx, components/ui/Card.tsx, components/ui/StatusChip.tsx, components/ui/Field.tsx, components/ui/Money.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none (fonts come through `next/font/google`)
**Manual steps:** none
**Stop and ask if:** an existing class name would have to change for a page to keep working

**Acceptance:**
- `/`, `/signin` and `/creators` show the off-white ground, black text and Manrope; a Bangla string on any page renders in Hind Siliguri, not boxes.
- No page still loads Anek Bangla (Network tab).
- Usable at 360px with no horizontal scroll. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.1 Tokens, fonts and UI primitives — card-pastels palette, Manrope + Hind Siliguri, Button/Card/StatusChip/Field/Money`
**Out of scope:** changing any page's layout; replacing existing class strings with the primitives (each screen task does its own).

## S.2a Landing: header, hero and money flow

**Goal:** the first two screens of `/` say what is sold and show the order tracker and how the money moves.

**Reads:** mission.md, this file's decisions, app/page.tsx, components/landing/Header.tsx, Hero.tsx, HowItWorks.tsx, lib/placeholder-creators.ts, convex/lib/config.ts; taste-skill `references/layout-v4.md` sections 1 and 2 and `assets/layout/hero-collage.html` (as a model only)

**Build:**
- `Header.tsx`: centred nav (How it works, Creators, Order types), app name on the left with a small stacked mark, "Sign in" and "Post a brief" on the right; on phones a full-screen menu behind a button that says its state (`aria-expanded`). Links stay `min-h-11` (B.13).
- `Hero.tsx` (one screen at 1440x900 and 390x844): h1 "Hire Bangladeshi creators to post your product on their page." Fact line: "From ৳{PRICE_MIN_TAKA}. Your money is held until the post is live." Buttons: "Post a brief" (`/signup`, primary) and "Join as a creator" (`/signup`, secondary). Right side, on a warm sand ground: a live-HTML order tracker window (creator name and avatar initial, product, "Post on their page", a four-step timeline Paid · Draft approved · Posted · Live day 3, with `StatusChip`s and `Money`), cut by the frame's right and bottom edge. One small card over its lower-left: "৳3,500 released to Tasnim"; it shows finished, holds 1.8s, then its three steps arrive 0.7s apart, restarts on hover, has a pause button, rests under reduced motion, and is hidden on phones. Enters once on load. Names and amounts come from `placeholderCreators`.
- `HowItWorks.tsx` (one screen): h2 "Your money moves only when the post does." A still diagram in HTML/CSS: Brand pays → Platform holds → three lanes: Draft approved; Post goes live, first part released; Post stayed up, the rest released (fee `PLATFORM_FEE_PERCENT`%). No numbered sticker steps.
- `app/page.tsx`: wrap the sections the new header needs; remove the `animate-sticker` usage; `.gitignore`: add `.taste-skill/` and `shots/`. `app/globals.css`: delete `animate-sticker`.

**Files:** app/page.tsx, components/landing/Header.tsx, components/landing/Hero.tsx, components/landing/HowItWorks.tsx, app/globals.css, .gitignore, docs/v2/STATUS.md
**Data:** none
**Config:** reads `PRICE_MIN_TAKA`, `PLATFORM_FEE_PERCENT`
**Allowed new dependencies:** none
**Manual steps:** user runs `npm run dev`
**Stop and ask if:** CreatorCards.tsx must change for the hero to build (it is S.2b's file)

**Acceptance:**
- At 1440x900 the hero fills the first screen alone with both buttons visible; at 390x844 likewise, the tracker below the text.
- The small card loops, pauses with its button, and is still under reduced motion.
- taste-skill `copy-lint.mjs` has no FAIL; `assets/layout/check.mjs` at 1440x900 and 390x844 has no hero finding.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.2a Landing header, hero and money flow — centred nav, order-tracker hero with release card, money-flow diagram`
**Out of scope:** creator cards, order types, footer (S.2b); real order data.

## S.2b Landing: creators, order types, creator band and footer

**Goal:** the rest of `/` shows real-looking creators, the three order types and the creator side, and the page passes the taste-skill gate.

**Reads:** this file's decisions, app/page.tsx, components/landing/CreatorCards.tsx, CtaBand.tsx, Footer.tsx, lib/placeholder-creators.ts, convex/lib/config.ts; taste-skill `references/photos.md` and `references/icons.md`

**Build:**
- `lib/placeholder-creators.ts`: add `photo` (path under `public/images/creators/`), `platform`, `followers`, `avgViews` to each placeholder. Photos are licensed stand-ins found with taste-skill `scripts/photos.mjs search` (young South Asian people filming with a phone or holding a product), saved under `public/images/creators/` at no more than 800px wide.
- `CreatorCards.tsx`: h2 "Creators who already make Reels for Bangladeshi buyers." Card grid on `Card`: 4:5 photo (zooms 1.02 on hover), name, category, real platform icon (Facebook, Instagram or TikTok, saved by `scripts/icons.mjs` into `public/icons/`), followers, average views, price with `Money`. Link: "Browse all creators" to `/creators`. `VideoFrame` and stickers removed.
- `components/landing/OrderTypes.tsx` (new): h2 "Pick what you pay for." Three cards: Post on their page (marked main), Video file for your ads, Both, each with one plain line from mission.md's order-type table.
- `components/landing/CreatorBand.tsx` (new, dark band): h2 "Get paid for the Reels you already make." A small payout list in `Money` and `StatusChip` (held, released), a "Join as a creator" button, and one row of categories and districts (Clothes, Cosmetics, Food, Gadgets, Dhaka, Chattogram, Sylhet, Khulna, Rajshahi) that scrolls slowly sideways, fades at both edges, pauses on hover, has a pause button, and rests under reduced motion.
- `CtaBand.tsx`: one large closing line "Post your first brief." with the primary button. `Footer.tsx`: columns (Product, For brands, For creators), the app name, and one line of photo credits from `scripts/photos.mjs credits`. `app/page.tsx`: section order hero, how, creators, order types, creator band, close.

**Files:** lib/placeholder-creators.ts, components/landing/CreatorCards.tsx, components/landing/OrderTypes.tsx, components/landing/CreatorBand.tsx, components/landing/CtaBand.tsx, components/landing/Footer.tsx, app/page.tsx, docs/v2/STATUS.md (plus the image and icon files under `public/`)
**Data:** none
**Config:** reads `PRICE_MIN_TAKA`
**Allowed new dependencies:** none
**Manual steps:** user runs `npm run dev`; user approves the photo and icon downloads when asked
**Stop and ask if:** a photo licence is unclear, or Hero.tsx still imports `VideoFrame`

**Acceptance:**
- Every section is one or two screens tall at 1440x900 with its h2 at the top; no caption under any photo; credits in one footer line.
- taste-skill `gate.mjs` against `http://localhost:3000/` ends with `GATE: PASS` (or each remaining FAIL is waived in `.taste-skill/waivers.json` with a reason).
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.2b Landing creators, order types and footer — photo creator cards, order-type cards, creator band with marquee, gate passed`
**Out of scope:** reading real creators from Convex on the landing page; a Bangla version of the copy (7.10).

## S.3 Auth and onboarding screens

**Goal:** sign up, sign in and role choice look like the new system.

**Reads:** this file's decisions, components/ui/*, app/signin/page.tsx, app/signup/page.tsx, app/onboarding/page.tsx, components/auth/AuthForm.tsx, RoleChoice.tsx, SignOutButton.tsx

**Build:**
- Pages: a centred `Card` up to 420px wide on `canvas`, app name above it linking to `/`.
- `AuthForm.tsx`: inputs through `Field` and `inputClass`; submit is a full-width primary `Button`; existing errors keep their text and show under their field or above the button.
- `RoleChoice.tsx`: two large selectable cards, "I'm a brand" (post briefs, hire creators) and "I'm a creator" (get paid for posts), selected state with an accent border; the save button and its states unchanged in behaviour.
- `SignOutButton.tsx`: secondary `Button` look; its failure message unchanged.

**Files:** app/signin/page.tsx, app/signup/page.tsx, app/onboarding/page.tsx, components/auth/AuthForm.tsx, components/auth/RoleChoice.tsx, components/auth/SignOutButton.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** user signs up a test account for the onboarding check
**Stop and ask if:** any auth call, redirect or error text would change

**Acceptance:**
- `/signin` and `/signup` show the centred card; a wrong password still shows the same error.
- After sign-up, the role cards show and saving a role still reaches the dashboard (user checks; agent does not sign in).
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.3 Auth and onboarding screens — centred card forms on Field/Button, role choice as two cards`
**Out of scope:** new auth providers, password reset.

## S.4 Dashboard shell and home cards

**Goal:** signed-in pages share a new shell: a side nav on desktop, a bottom tab bar on phones.

**Reads:** this file's decisions, components/ui/*, components/dashboard/DashboardShell.tsx, ProfileStatusCard.tsx, StatCard.tsx, app/creator/page.tsx, app/brand/page.tsx, app/dashboard/page.tsx

**Build:**
- `DashboardShell.tsx`: same links as now. From 1024px a fixed left side nav (app name, links, sign-out at the bottom); below 1024px a top bar with the app name and a bottom tab bar of the links (each at least 44px, active link in accent), with page padding so nothing sits under it.
- `StatCard.tsx`: `Card` with a small label and the number in the mono font; linked cards lift. `ProfileStatusCard.tsx`: `StatusChip` for the profile state (approved = live, waiting = held).
- `app/creator/page.tsx`, `app/brand/page.tsx`, `app/dashboard/page.tsx`: page heading and the card grid on the new spacing; data and redirects unchanged.

**Files:** components/dashboard/DashboardShell.tsx, components/dashboard/ProfileStatusCard.tsx, components/dashboard/StatCard.tsx, app/creator/page.tsx, app/brand/page.tsx, app/dashboard/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** user signs in as a creator and as a brand for the checks
**Stop and ask if:** a nav link has to be added or removed

**Acceptance:**
- At 1440 the side nav shows every existing link; at 390 the bottom tab bar shows them and the last card is not hidden under it (user checks signed in).
- The 1.6 browser check at 360px is done on the new shell; tick 1.6's note if it passes.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.4 Dashboard shell — side nav on desktop, bottom tab bar on phones, mono stat cards, status chips`
**Out of scope:** new dashboard data, notifications (7.3).

## S.5 Creator directory and public profile

**Goal:** `/creators` and `/creators/[profileId]` look like a modern directory with 9:16 video tiles.

**Reads:** this file's decisions, components/ui/*, app/creators/page.tsx, app/creators/[profileId]/page.tsx, components/directory/DirectoryFilters.tsx, components/video/SignedVideo.tsx

**Build:**
- `DirectoryFilters.tsx`: search field plus category and platform filters as chip rows that scroll sideways inside themselves on phones; URL behaviour unchanged.
- `app/creators/page.tsx`: result cards on `Card` (name, category, platforms, followers, price with `Money`), "Load more" as a secondary `Button`, the same empty state text.
- `app/creators/[profileId]/page.tsx`: header with name, category, price and a primary "Hire this creator" `Button` (same link as now); samples as a 9:16 tile grid; social accounts with followers and average views.
- `SignedVideo.tsx`: 9:16 frame, `--radius-card`, a quiet loading state on `paper`; signing and expiry logic unchanged.

**Files:** app/creators/page.tsx, app/creators/[profileId]/page.tsx, components/directory/DirectoryFilters.tsx, components/video/SignedVideo.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a filter or query argument would change

**Acceptance:**
- Filters still change the URL and the results; a creator page still plays approved samples.
- Usable at 360px with no horizontal scroll (the chip rows scroll inside themselves); tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.5 Directory and creator profile — chip filters, creator cards, 9:16 sample tiles`
**Out of scope:** new filters, ratings (7.5).

## S.6a Brand briefs

**Goal:** writing and listing briefs uses the new form system.

**Reads:** this file's decisions, components/ui/*, components/brand/BriefForm.tsx, app/brand/briefs/page.tsx, app/brand/briefs/new/page.tsx

**Build:**
- `BriefForm.tsx`: templates as three selectable cards at the top; every input on `Field` with its error under it; textareas tall enough for Bangla text (`line-height: 1.7`, at least 6 rows); the declared-value field show/hide unchanged; sticky save bar on phones with a full-width primary `Button`.
- `app/brand/briefs/page.tsx`: briefs as `Card`s with title, product, deadline and sent orders as `StatusChip`s ("waiting for payment" = held); "New brief" primary button.
- `app/brand/briefs/new/page.tsx`: page heading on the new spacing.

**Files:** components/brand/BriefForm.tsx, app/brand/briefs/page.tsx, app/brand/briefs/new/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** user signs in as a brand for the checks
**Stop and ask if:** any field, template text or validation message would change

**Acceptance:**
- Picking "Unboxing" still fills goals, tone and requirements; an empty title still shows its error under the field (user checks signed in).
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.6a Brand briefs — template cards, Field-based form, sticky save bar, brief cards`
**Out of scope:** brief editing, Bangla templates.

## S.6b Brand hire and profile

**Goal:** hiring a creator and the brand profile use the new form system.

**Reads:** this file's decisions, components/ui/*, components/brand/HireForm.tsx, app/brand/hire/[profileId]/page.tsx, components/brand/BrandProfileForm.tsx, app/brand/profile/page.tsx

**Build:**
- `HireForm.tsx`: order type as three selectable cards (Post on their page marked main), brief picker on `Field`, a summary box with the price in `Money`; the send button and its messages unchanged.
- `app/brand/hire/[profileId]/page.tsx`: creator summary (name, category, price) beside the form from 1024px, above it on phones.
- `BrandProfileForm.tsx` and `app/brand/profile/page.tsx`: inputs on `Field`, primary save `Button`, the success message unchanged.

**Files:** components/brand/HireForm.tsx, app/brand/hire/[profileId]/page.tsx, components/brand/BrandProfileForm.tsx, app/brand/profile/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** user signs in as a brand for the checks
**Stop and ask if:** an order-type value or message text would change

**Acceptance:**
- Sending a `post_on_page` order still shows "Sent to <creator> — waiting for payment"; a duplicate still shows its message (user checks signed in).
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.6b Brand hire and profile — order-type cards, money summary, Field-based profile form`
**Out of scope:** checkout (4.4).

## S.7a Creator orders and samples

**Goal:** the creator's orders and samples pages use the new cards and chips.

**Reads:** this file's decisions, components/ui/*, components/creator/IncomingOrderList.tsx, SampleList.tsx, SampleUploader.tsx, app/creator/orders/page.tsx, app/creator/samples/page.tsx

**Build:**
- `IncomingOrderList.tsx`: `Card` per order with brand name, title, order type, price in `Money`, deadline, and a `StatusChip` ("Waiting for brand payment" = held); "Show brief" toggle unchanged; the same empty state.
- `SampleList.tsx`: 9:16 tiles with a review `StatusChip` (approved = live, waiting = held, declined = refunded) and the delete action as a secondary button.
- `SampleUploader.tsx`: a drop area on `paper` with a dashed `line` border, the limits in one line, progress as a thin accent bar; limits and upload logic unchanged.
- The two pages: heading and spacing only.

**Files:** components/creator/IncomingOrderList.tsx, components/creator/SampleList.tsx, components/creator/SampleUploader.tsx, app/creator/orders/page.tsx, app/creator/samples/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** user signs in as a creator for the checks
**Stop and ask if:** a status label or limit message would change

**Acceptance:**
- A new upload still shows "Waiting for review" (now as a chip); an incoming order still shows "Waiting for brand payment" (user checks signed in).
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.7a Creator orders and samples — order cards with status chips, 9:16 sample tiles, new uploader`
**Out of scope:** accept or decline (4.5), earnings (5.8).

## S.7b Creator profile form

**Goal:** the creator profile form uses the new form system.

**Reads:** this file's decisions, components/ui/*, components/creator/CreatorProfileForm.tsx, app/creator/profile/page.tsx

**Build:**
- `CreatorProfileForm.tsx`: sections (About you, Social pages, Price) on `Card`; inputs on `Field` with errors under them; each social account as a row with platform, followers and average views and a remove button; price input with a `৳` prefix; primary save `Button`. Limits and messages unchanged.
- `app/creator/profile/page.tsx`: heading and spacing only.

**Files:** components/creator/CreatorProfileForm.tsx, app/creator/profile/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** user signs in as a creator for the checks
**Stop and ask if:** a field or validation message would change

**Acceptance:**
- Saving with price 499 still shows the minimum-price error under the price field (user checks signed in).
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.7b Creator profile form — sectioned cards, social account rows, Field-based inputs`
**Out of scope:** verification video (7.7).

## S.8 Admin review screen

**Goal:** the admin review page reads as a dense work tool in the same system.

**Reads:** this file's decisions, components/ui/*, components/admin/CreatorReviewList.tsx, app/admin/page.tsx

**Build:**
- `CreatorReviewList.tsx`: tabs as a segmented control; each creator or sample as a compact row (name, category, followers, `StatusChip`) with approve as primary and decline/unapprove as secondary `Button`s; sample videos in small 9:16 tiles. Queries and mutations unchanged.
- `app/admin/page.tsx`: heading and spacing only.

**Files:** components/admin/CreatorReviewList.tsx, app/admin/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** user signs in as an admin for the checks
**Stop and ask if:** the file must be split to stay under 300 changed lines (propose the split first)

**Acceptance:**
- Approve and decline still move a sample out of "New samples" (user checks signed in).
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `S.8 Admin review screen — segmented tabs, compact review rows, status chips`
**Out of scope:** the Phase 6 admin lists, ledger and disputes.
