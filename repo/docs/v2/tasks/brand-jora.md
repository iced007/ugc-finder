# Brand specs: JORA identity, screen by screen

Rebrands the product as **JORA** (জোড়া, "a pair"): a marketplace that brings brands and UGC creators together and makes their collaborations easier and more reliable. **This replaces `styling-01.md` in full** (its card-pastels palette, Manrope and JetBrains Mono, magenta accent). No S.* task was started, so nothing is undone.

Tagline: **Better connections. Better content.** Supporting lines: "Where brands meet creators.", "Good collaborations start here.", "Create together. Grow together."

## Decisions

- **Tokens keep their names**, as styling-01 planned, so every existing class picks up the new look in J.2 without touching ~70 files. New tokens are added; none renamed. Later tasks replace long class strings with `components/ui/` primitives screen by screen.
- **Palette.** Values are fixed here; contrast ratios checked against `canvas` unless named.

  | Token | Hex | Role |
  | --- | --- | --- |
  | `canvas` | `#F5F1E9` | Warm cream page ground (marketing and app) |
  | `sand` (new) | `#EDE6D9` | Alternate cream band on marketing pages |
  | `paper`, `card` (new) | `#FFFFFF` | Cards, fields, dashboard surfaces |
  | `ink` | `#252925` | Charcoal, primary text (13.1:1) |
  | `ink-soft` | `#5E625A` | Secondary text (5.5:1, 6.2:1 on white). The brief's `#777B73` fails 4.5:1 for small text, so it is kept as `muted` (new) for placeholders, disabled text and text 18px+ only |
  | `line` | `#E3DDD1` | Hairline borders |
  | `primary` (new) | `#263C32` | Forest green: primary buttons, nav active state, trust moments. White text on it is 11.8:1 |
  | `primary-soft` (new) | `#E3EAE5` | Selected rows, active nav ground |
  | `accent` | `#D47752` | Terracotta: logo, numerals 24px+, icons and decorative marks. Only 2.8:1 on `canvas`, so never text under 24px, never the only sign of a state, never white text on it (3.2:1) |
  | `accent-ink` | `#A4502F` | Terracotta text under 24px (4.95:1), links and the focus ring |
  | `accent-soft` | `#F8E3D9` | Terracotta tint, text selection |
  | `highlight` (new) | `#F0C879` | Soft yellow, used sparingly: "New" markers, one underline per page. Text on it is `ink` |

- **Status tones** (labels always shown, never colour alone): `neutral` pending (`ink-soft` on `#ECE7DD`), `progress` in progress (`#2A5DA8` on `#E2EAF6`), `done` approved or completed (`#2F6B47` on `#E1EEE4`), `attention` waiting on someone (`pending` `#8A4B08` on `pending-soft` `#F6E7C8`), `stopped` refunded, declined, cancelled or disputed (`danger` `#A1251B` on `danger-soft` `#F6DCD7`). New tokens: `info`, `info-soft`, `success`, `neutral-soft`; `success-soft` changes value.
- **Type.** Plus Jakarta Sans (headings 700, display 800, tracking `-0.02em`, line height 1.1) and Inter (body 400 at line height 1.6, labels 500, buttons 600). Bangla falls through to Hind Siliguri in both stacks, because neither covers Bengali script. Anek Bangla and every `font-stretch` go. Money uses Inter with `tabular-nums`, no mono font.
- **Shape and depth.** `--radius-control: 10px`, `--radius-card: 16px`, pills for chips only. One shadow, `--shadow-card: 0 1px 2px rgb(37 41 37 / 0.05), 0 8px 24px -12px rgb(37 41 37 / 0.12)`, for white cards on cream; dashboards rely on borders. No gradients, glass or scroll animations. Hover is a colour change; reduced motion rests everything.
- **Logo.** Updated 2026-12-01 after a design round on a canvas: a `Jora` wordmark drawn as SVG paths (not live text). J and r are outlined from Urbanist 900 (slanted J top, tapered hook, rounded r shoulder), the a from Bricolage Grotesque 800 (no foot, opened bowl), both OFL. The **o** is a vertical 9:16 phone screen with a terracotta record dot, for creators making content. The **icon** is that phone alone, cream outline and terracotta dot on a `primary` rounded square (radius 22%). Full rules in `docs/v2/brand.md`, "Logo". Avoid interlocking rings, chain links, speech bubbles and handshakes.
- **Voice.** Simple, direct, friendly. Headline "Great brands deserve great creators." Creator side "Your content deserves opportunities." Brand side "Find the right creators for your next campaign." Trust line "Clear expectations. Fair collaboration. Transparent payments." No buzzwords, no exclamation marks, no emoji, sentence case everywhere.
- **Payments are simulated.** No screen may say money is held in escrow, safe, protected, guaranteed or transferred. Money on hold reads "On hold for this order". Every screen that shows a payment amount to a brand or creator also shows `SIMULATED_PAYMENT_NOTE` ("Test mode: payments are simulated and no real money moves."). Status keys such as `paid_in_escrow` stay as they are; only visible copy changes.
- **No logic changes.** These tasks change markup, classes, copy and static assets only: no Convex functions, schema, validation, routing or auth. A task that seems to need one stops and asks.
- **Order.** Do the tasks in order, one per session. J.0 to J.3 come first; J.4a to J.12b depend only on J.3 and may run in any order after it, except that J.4a comes before J.4b. J.0 adds a `## Brand: JORA` section to `docs/v2/STATUS.md`, after "Phase 6", with one unticked line per task below.

## J.0 Brand docs

**Goal:** the brand rules live in one doc, and the old styling spec points at this one.

**Reads:** this file's decisions, AGENTS.md (first paragraph and the docs table), docs/v2/tech-stack.md section 1 (Styling row), the first 8 lines of docs/v2/tasks/styling-01.md

**Build:**
- `docs/v2/brand.md`: brand overview, personality (is and is not), palette and status tones with roles and contrast, type scale, radius and shadow, logo usage (clear space = the height of the `o`, minimum sizes 72px wordmark and 16px icon, do and don't), voice with the example lines above, and the simulated-payment rule.
- AGENTS.md: title line becomes "JORA: agent rules", the one-line description names JORA, and the docs table gains `docs/v2/brand.md` ("Colours, type, logo and copy rules for any UI task").
- tech-stack.md section 1: Styling row reads "Tokens in `app/globals.css` (`@theme`); rules in `docs/v2/brand.md`".
- styling-01.md: one line under its title: "Superseded by `brand-jora.md`. Do not start these tasks."
- STATUS.md: add the `## Brand: JORA` section (see Order) with this task ticked.

**Files:** docs/v2/brand.md, AGENTS.md, docs/v2/tech-stack.md, docs/v2/tasks/styling-01.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** an AGENTS.md rule other than the title, description and docs table would need to change

**Acceptance:**
- brand.md covers every heading listed in Build and repeats this file's hex values exactly.
- AGENTS.md links brand.md; styling-01.md carries the superseded line.

**STATUS line:** `J.0 Brand docs — brand.md guidelines, AGENTS and tech-stack point at it, styling-01 superseded`
**Out of scope:** any code change.

## J.1 Logo artwork

**Goal:** JORA has a finished wordmark, dark wordmark, monochrome wordmark, icon and favicon as SVG, plus a `Logo` component.

**Reads:** this file's Logo and Palette decisions, docs/v2/brand.md (logo usage)

**Build:**
- `public/logo/jora-wordmark.svg` (`ink` letters, `accent` right half of the `o`), `jora-wordmark-dark.svg` (`canvas` letters, same accent), `jora-mono.svg` (`currentColor`, hairline gap in the `o`), `jora-icon.svg` (icon on the `primary` square). Hand-drawn paths on a clean grid, no embedded fonts or raster images, each under 4 KB, with a `<title>`.
- `app/icon.svg`: the icon, simplified so the `o` reads at 16px. Delete `app/favicon.ico` (allowed for this task only) so the SVG icon is the one served.
- `components/ui/Logo.tsx`: `variant` `wordmark` | `icon`, `tone` `light` | `dark` | `mono`; inline SVG from the same paths, `aria-label="JORA"` when used alone, `aria-hidden` when next to visible text; height set by a `className`.

**Files:** public/logo/jora-wordmark.svg, public/logo/jora-wordmark-dark.svg, public/logo/jora-mono.svg, public/logo/jora-icon.svg, app/icon.svg, app/favicon.ico (delete), components/ui/Logo.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** the owner looks at the five files at 16px, 32px and 200px wide and approves the artwork before the task is ticked.
**Direction (2026-12-01):** the owner's reference is a heavy, compact wordmark with tight spacing, squarish ovals and flat-cut stroke ends. It is the logo of an existing company that uses the name Jora, so the mark takes only that general feel, never its letterforms: lowercase with a square `j` dot, the two-half `o` and a one-storey low-bowl `a` (the reference has a capital `J`, a full-ring `o` and a two-storey `a`).
**Stop and ask if:** the two-half `o` does not read at 16px; propose a simpler icon instead of guessing

**Acceptance:**
- Each SVG opens in a browser with no errors and matches its description; the browser tab shows the new icon on `/`.
- The wordmark is legible at 72px wide on `canvas` and the dark version on `primary`.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.1 Logo artwork — jora wordmark (light, dark, mono), two-half o icon, SVG favicon, Logo component`
**Out of scope:** using the logo in the header or anywhere else (J.4 to J.6); social or email templates.

## J.2 Tokens, fonts and name

**Goal:** every page shows the cream ground, charcoal text, Plus Jakarta Sans and Inter, and says JORA.

**Reads:** this file's decisions, app/globals.css, app/layout.tsx, lib/config.ts

**Build:**
- `app/globals.css`: new values for the existing tokens and the new tokens in the palette and status tables. Add `--radius-control`, `--radius-card`, `--shadow-card`. Base: headings Plus Jakarta Sans 700, `letter-spacing: -0.02em`, `line-height: 1.1`, no `font-stretch`; body Inter. Focus ring 2px `accent-ink` with a 2px offset. Keep `animate-sticker` (J.4 removes it) and the reduced-motion block.
- `app/layout.tsx`: load `Plus_Jakarta_Sans` (latin, 600/700/800), `Inter` (latin) and `Hind_Siliguri` (bengali, 400/500/600) through `next/font/google`; remove `Anek_Bangla`. `--font-display` is Plus Jakarta Sans then Hind Siliguri; `--font-sans` is Inter then Hind Siliguri. Title template `"%s | JORA"`, default title "JORA | Better connections. Better content." Description: "JORA brings Bangladeshi brands and UGC creators together. Find creators, agree a brief and get content made."
- `lib/config.ts`: `APP_NAME = "JORA"`.

**Files:** app/globals.css, app/layout.tsx, lib/config.ts, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none (fonts come through `next/font/google`)
**Manual steps:** none
**Stop and ask if:** an existing class name would have to change for a page to keep working

**Acceptance:**
- `/`, `/signin` and `/creators` show the cream ground, charcoal text, Plus Jakarta Sans headings and Inter body; a Bangla string renders in Hind Siliguri, not boxes.
- No request loads Anek Bangla (Network tab). The header and footer say "JORA".
- Usable at 360px with no horizontal scroll. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.2 Tokens, fonts and name — JORA palette and status tokens, Plus Jakarta Sans + Inter, APP_NAME JORA`
**Out of scope:** changing any page's layout or class strings.

## J.3 UI primitives and status tones

**Goal:** five shared primitives exist, and every order status has a tone.

**Reads:** this file's decisions, app/globals.css (tokens only), lib/orderStatus.ts, components/dashboard/StatCard.tsx (as a usage example only)

**Build:**
- `components/ui/Button.tsx`: `variant` `primary` (`primary` fill, white text, hover 90%), `secondary` (white, `line` border, hover `ink` border), `ghost` (text only, `primary-soft` hover); `size` `md` (min-h-11) | `lg` (min-h-12); renders `next/link` when `href` is given, else `<button>`; `rounded-(--radius-control)`; disabled uses `muted` text on `neutral-soft` with `cursor-not-allowed`.
- `components/ui/Card.tsx`: `card` ground, `line` border, `rounded-(--radius-card)`, optional `raised` adds `--shadow-card`; with `href` it is a link whose border darkens on hover.
- `components/ui/StatusChip.tsx`: `tone` `neutral` | `progress` | `done` | `attention` | `stopped` and children text; pill with the tone's soft ground and strong text.
- `components/ui/Field.tsx`: visible label, optional hint, error under the field linked by `aria-describedby`; export `inputClass` (min-h-11, white, `line` border, `accent-ink` focus ring).
- `components/ui/Money.tsx`: `৳` plus `Intl.NumberFormat("en-BD")`, `tabular-nums`.
- `lib/orderStatus.ts`: add `STATUS_TONES` (every status key to a tone: `draft` and `awaiting_payment` neutral; `paid_in_escrow` to `posted` and `delivered` progress; `revision_requested` and `disputed` attention; `live_period`, `completed`, `approved`, `paid_out` done; `declined`, `cancelled`, `expired`, `refunded`, `removed_early` stopped) and `SIMULATED_PAYMENT_NOTE`. Existing labels stay.

**Files:** components/ui/Button.tsx, components/ui/Card.tsx, components/ui/StatusChip.tsx, components/ui/Field.tsx, components/ui/Money.tsx, lib/orderStatus.ts, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a status key in tech-stack.md section 7 is missing from `STATUS_LABELS`

**Acceptance:**
- `STATUS_TONES` is typed `Record<status, Tone>`, so typecheck fails if a status is left out.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.3 UI primitives and status tones — Button/Card/StatusChip/Field/Money, STATUS_TONES, simulated payment note`
**Out of scope:** replacing class strings in existing screens.

## J.4a Landing: header and hero

**Goal:** the first screen of `/` introduces JORA in the new voice, with the logo, and makes no payment promises.

**Reads:** this file's decisions, docs/v2/brand.md (voice), app/page.tsx, components/landing/Header.tsx, components/landing/Hero.tsx

**Build:**
- `Header.tsx`: `Logo` wordmark linking to `/`; links How it works, Creators; "Sign in" (ghost) and "Get started" (primary). Phone menu behind a button with `aria-expanded`. Links stay `min-h-11` (B.13).
- `Hero.tsx`: centred text on `canvas`: eyebrow "Where brands meet creators.", h1 "Great brands deserve great creators.", the supporting line from the brief, buttons "Find creators" (`/creators`, primary) and "Join as a creator" (`/signup`, secondary). Three step cards on the two sides (left 1 and 3, right 2): "Find a creator", "Agree the brief", "Get your content", each a white `Card` with an `accent` numeral and one short line. On phones the cards stack under the text in the order 1, 2, 3. It no longer imports `VideoFrame`.
- `app/page.tsx`: wrap the sections the new header needs.

**Files:** app/page.tsx, components/landing/Header.tsx, components/landing/Hero.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the header needs a route that does not exist

**Acceptance:**
- At 1440px the hero text is centred with step cards on both sides; at 390px the cards stack under the text in the order 1, 2, 3.
- No visible text in the header or hero says escrow, safe, protected or guaranteed.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.4a Landing: header and hero — logo header, centred hero with step cards on both sides`
**Out of scope:** the sections below the hero (J.4b), new routes, animation.

## J.4b Landing: sections and footer

**Goal:** the rest of `/` explains the product for both sides and ends with the simulated-payment note.

**Reads:** this file's decisions, docs/v2/brand.md (voice), components/landing/HowItWorks.tsx, CreatorCards.tsx, CtaBand.tsx, Footer.tsx, lib/placeholder-creators.ts, app/globals.css (`animate-sticker` only)

**Build:**
- `HowItWorks.tsx`: on a `sand` band, h2 "Good collaborations start here." Two columns, brands and creators, with three plain steps each, and the trust line underneath.
- `CreatorCards.tsx`: white `Card`s with `Money` prices; remove the rotated stickers. `CtaBand.tsx`: `primary` band, h2 "Create together. Grow together.", one white button. `Footer.tsx`: dark wordmark, tagline, `SIMULATED_PAYMENT_NOTE`.
- `app/globals.css`: delete `animate-sticker` and its keyframes.

**Files:** components/landing/HowItWorks.tsx, components/landing/CreatorCards.tsx, components/landing/CtaBand.tsx, components/landing/Footer.tsx, app/globals.css, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a section needs real creator data instead of `placeholderCreators`

**Acceptance:**
- No visible text on `/` says escrow, safe, protected or guaranteed; the footer shows the simulated-payment note.
- `grep -rn animate-sticker app components` finds nothing.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.4b Landing: sections and footer — brand/creator how-it-works, creator cards, CTA band, footer note`
**Out of scope:** testimonials, an "Order types" page, animation.

## J.5 Sign-in, sign-up and onboarding

**Goal:** the auth and onboarding screens carry the logo and the shared primitives.

**Reads:** this file's decisions, the Files below

**Build:**
- `AuthScreen.tsx`: `Logo` wordmark above a white `Card` (raised) on `canvas`; the side line "Your content deserves opportunities." on sign-up only.
- `AuthForm.tsx`, `AuthCardFields.tsx`, `ForgotPasswordForm.tsx`, `ResetPasswordForm.tsx`, `ValidateEmail.tsx`: inputs use `inputClass` and `Field`, submit buttons `Button` primary, secondary links `accent-ink`. Change only class strings and wrappers, never handlers or validation.
- `RoleChoice.tsx`: two `Card`s, "I'm a brand" ("Find the right creators for your next campaign.") and "I'm a creator" ("Your content deserves opportunities."), the selected one with a `primary` border and `primary-soft` ground.

**Files:** components/auth/AuthScreen.tsx, components/auth/AuthForm.tsx, components/auth/AuthCardFields.tsx, components/auth/ForgotPasswordForm.tsx, components/auth/ResetPasswordForm.tsx, components/auth/ValidateEmail.tsx, components/auth/RoleChoice.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the change to AuthForm.tsx passes 120 lines

**Acceptance:**
- `/signin`, `/signup`, `/forgot-password` and `/onboarding` show the logo, white card, primary buttons and `accent-ink` focus ring.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.5 Sign-in, sign-up and onboarding — logo, raised auth card, Field/Button primitives, role cards`
**Out of scope:** Google sign-in (A.5, A.6), any change to auth behaviour.

## J.6 Dashboard shell, directory and creator profile

**Goal:** the signed-in shell and the creator directory look like one product with the landing page.

**Reads:** this file's decisions, the Files below

**Build:**
- `DashboardShell.tsx`: `Logo` icon plus wordmark top left, nav with the active item on `primary-soft` and `primary` text, white content cards on `canvas`.
- `StatCard.tsx`, `ProfileStatusCard.tsx`: `Card`, `Money` where a value is taka, `StatusChip` for profile state. `SignOutButton.tsx`: `Button` ghost.
- `app/creators/page.tsx`, `DirectoryFilters.tsx`: `Field`/`inputClass` filters, creator results as `Card href`. h1 "Find the right creators for your next campaign."
- `app/creators/[profileId]/page.tsx`: `Card` sections, price with `Money`, "Hire" as `Button` primary.

**Files:** components/dashboard/DashboardShell.tsx, components/dashboard/StatCard.tsx, components/dashboard/ProfileStatusCard.tsx, components/auth/SignOutButton.tsx, app/creators/page.tsx, components/directory/DirectoryFilters.tsx, app/creators/[profileId]/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a filter would need a query change

**Acceptance:**
- `/creators` and a creator page show the new cards, filters and buttons; the dashboard nav marks the current page.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.6 Dashboard shell, directory and creator profile — logo nav with active state, Card/Money/StatusChip, directory cards`
**Out of scope:** new filters, sorting or search behaviour.

## J.7 Payment wording and order status

**Goal:** order lists, the timeline and money boxes use status chips and make no escrow claims.

**Reads:** this file's Payments and Status decisions, lib/orderStatus.ts, the Files below

**Build:**
- Every visible "Held in escrow", "held safely" or similar becomes "On hold for this order" (or "On hold now" in admin totals). `SIMULATED_PAYMENT_NOTE` shows under each money box and next to the brand's pay button.
- `OrderTimeline.tsx`: steps in `ink`, current step with a `StatusChip` using `STATUS_TONES`, amounts with `Money`.
- `IncomingOrderList.tsx`, `app/brand/briefs/page.tsx`, `EarningsView.tsx`: each order shows `STATUS_LABELS` inside a `StatusChip` with its tone; amounts with `Money`.
- `BrandOrderView.tsx`, `CreatorOrderView.tsx`: status header with `StatusChip`, action buttons with `Button`, wording above. `LedgerView.tsx`: wording above only.

**Files:** components/orders/OrderTimeline.tsx, components/creator/IncomingOrderList.tsx, app/brand/briefs/page.tsx, components/creator/EarningsView.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, components/admin/LedgerView.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a label needs a status key that does not exist

**Acceptance:**
- `grep -rni "escrow" app components` finds no visible copy (identifiers like `paid_in_escrow` are fine).
- Each order list shows a coloured chip with a readable label; the brand order page shows the simulated-payment note.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.7 Payment wording and order status — no escrow claims, simulated-payment note, StatusChip tones on lists and timeline`
**Out of scope:** the panels in J.10 and J.11, any ledger or state-machine change.

## J.8 Profiles, samples and account

**Goal:** the creator and brand forms and the sample screens use the shared primitives.

**Reads:** this file's decisions, the Files below

**Build:**
- `CreatorProfileForm.tsx`, `BrandProfileForm.tsx`, `EmailSettings.tsx`, `ConfirmEmailChange.tsx`: `Field`/`inputClass`, `Button` primary for save, `Card` sections. Class strings and wrappers only.
- `SampleUploader.tsx`, `SampleList.tsx`: upload area as a dashed `line` `Card`, progress bar in `primary`, review state as `StatusChip` (Approved `done`, Waiting for review `neutral`, Declined `stopped`).

**Files:** components/creator/CreatorProfileForm.tsx, components/brand/BrandProfileForm.tsx, components/account/EmailSettings.tsx, components/account/ConfirmEmailChange.tsx, components/creator/SampleUploader.tsx, components/creator/SampleList.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the changes pass 300 lines; split the account files into their own task

**Acceptance:**
- `/creator/profile`, `/brand/profile` and `/creator/samples` show the new fields, buttons and chips with no change in behaviour.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.8 Profiles, samples and account — Field/Button/Card on forms, sample review chips`
**Out of scope:** new profile fields, avatar upload.

## J.9 Briefs and hiring

**Goal:** writing a brief and hiring a creator feel like one guided flow.

**Reads:** this file's decisions, the Files below

**Build:**
- `BriefForm.tsx`: `Card` per section (product, goals, requirements), `Field`/`inputClass`, template picker as selectable `Card`s, `Button` primary "Save brief".
- `HireForm.tsx` and `app/brand/hire/[profileId]/page.tsx`: creator summary `Card` with `Money` price, order type as three selectable `Card`s ("Post on your page", "Video file for your ads", "Both"), `Button` primary to send. `app/brand/briefs/new/page.tsx`: heading and wrapper only.

**Files:** components/brand/BriefForm.tsx, components/brand/HireForm.tsx, app/brand/hire/[profileId]/page.tsx, app/brand/briefs/new/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the changes pass 300 lines

**Acceptance:**
- A brand can still save a brief and send an order with no change in behaviour; empty fields show the inline errors in `danger`.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.9 Briefs and hiring — sectioned brief form, order-type cards, primitives`
**Out of scope:** new templates or order types.

## J.10 Order panels: drafts and notes

**Goal:** the draft and notes panels on both order pages match the new system.

**Reads:** this file's decisions, the Files below

**Build:**
- `DeliveryPanel.tsx`: version list as `Card`s with a `StatusChip` per version, upload progress in `primary`, approve as `Button` primary and request changes as `Button` secondary, countdown text in `ink-soft`. Class strings and wrappers only.
- `OrderNotes.tsx`: own notes on `primary-soft`, the other side's on white, composer with `inputClass` and `Button`.

**Files:** components/orders/DeliveryPanel.tsx, components/orders/OrderNotes.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the changes pass 300 lines; do OrderNotes in its own session

**Acceptance:**
- On an order page, the draft panel and notes look like the rest of the app, with no change in behaviour.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.10 Order panels: drafts and notes — version cards with chips, primitives, note bubbles`
**Out of scope:** any upload, review or timer change.

## J.11 Order panels: posting and shipment

**Goal:** the posting and shipment panels match the new system, with no payment claims.

**Reads:** this file's decisions, the Files below

**Build:**
- `PostPanel.tsx`: post proof and insights as `Card`s, removal states as `StatusChip`s, buttons as `Button`. Copy that says the held amount was refunded reads "The amount on hold was returned to the brand."
- `ShipmentPanel.tsx`: courier and stage as `Card` plus `StatusChip`, tracking link in `accent-ink`, buttons as `Button`.

**Files:** components/orders/PostPanel.tsx, components/orders/ShipmentPanel.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the changes pass 300 lines; do ShipmentPanel in its own session

**Acceptance:**
- The posting and shipment panels look like the rest of the app, with no change in behaviour and no escrow wording.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.11 Order panels: posting and shipment — Card/StatusChip/Button, refund wording`
**Out of scope:** any posting, proof, shipment or timer change.

## J.12a Admin: tabs and lists

**Goal:** the admin tabs and lists use the same chips and primitives as the rest of the app.

**Reads:** this file's decisions, the Files below

**Build:**
- `AdminDashboard.tsx`: tabs as a segmented control (`primary-soft` active), white `Card` panels.
- `OrderList.tsx`, `UserList.tsx`, `PersonSearch.tsx`, `ActivityLog.tsx`: statuses as `StatusChip` with `STATUS_TONES`, amounts with `Money`, buttons as `Button`. "Held now" reads "On hold now". Class strings and wrappers only.

**Files:** components/admin/AdminDashboard.tsx, components/admin/OrderList.tsx, components/admin/UserList.tsx, components/admin/PersonSearch.tsx, components/admin/ActivityLog.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the changes pass 300 lines

**Acceptance:**
- `/admin` tabs, order list, user list, search and activity log show chips and buttons with no change in behaviour.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.12a Admin: tabs and lists — segmented tabs, StatusChip/Money/Button on admin lists`
**Out of scope:** new admin features or filters.

## J.12b Admin: reviews, disputes and reports

**Goal:** the admin review, dispute and removal screens match the rest of the admin area.

**Reads:** this file's decisions, the Files below

**Build:**
- `CreatorReviewList.tsx`, `DisputeList.tsx`, `RemovalReportList.tsx`: states as `StatusChip`, amounts with `Money`, buttons as `Button` (destructive actions `secondary` with `danger` text), confirmations in a `danger-soft` box. "Held" labels read "On hold". Class strings, wrappers and those labels only.

**Files:** components/admin/CreatorReviewList.tsx, components/admin/DisputeList.tsx, components/admin/RemovalReportList.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the changes pass 300 lines

**Acceptance:**
- The creator review, dispute and removal tabs show chips and buttons with no change in behaviour.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.12b Admin: reviews, disputes and reports — StatusChip/Money/Button, danger confirmations`
**Out of scope:** new admin features, any change to dispute outcomes.

## J.13 Hero headline in Octopia Neue

**Goal:** the landing hero's headline is set in Octopia Neue, with "Better content." in `accent-ink`, and the eyebrow line is gone.

**Reads:** docs/v2/brand.md sections Typography and Colour, app/layout.tsx, app/globals.css lines 1 to 10 and the heading base rule, components/landing/IntroHero.tsx (the two hero `h1`s and the "Where brands meet creators." line only)

**Build:**
- Owner decision 2026-12-07 after a mockup: Octopia Neue (Death of Typography, SIL Open Font License, one weight, no Bengali) for the hero headline only. This changes the Display row in brand.md, which was Plus Jakarta Sans 800.
- `app/fonts/DTOctopiaNeue-Regular.otf`: the owner's copy (see **Manual steps**). `app/layout.tsx`: load it with `next/font/local` as `--font-hero`, `display: "swap"`, with a comment naming the font, its foundry and the OFL.
- `app/globals.css`: `--font-hero: var(--font-octopia), var(--font-hind), Georgia, serif;` next to `--font-display`.
- `IntroHero.tsx`: both hero `h1`s (phone and desktop) use `font-hero`, weight 400, `letter-spacing: -0.01em`, line height 0.98; 76px from 1024px, 48px below. The second line, "Better content.", is wrapped in a `span` with `text-accent-ink`. Remove the "Where brands meet creators." `p` and its `--in` step, and close the gap it leaves so the headline starts where the eyebrow did. No other timing, copy or layout changes.
- `docs/v2/brand.md`: Display row becomes "Octopia Neue · 76px / 0.98 (48px on phones) · 400 · Landing hero headline only; second line `accent-ink`". Add one line under the type table: Octopia Neue is under the SIL OFL; credit "Octopia Neue by Death of Typography" wherever font credits are listed; never use it below 40px or for Bangla.

**Files:** app/fonts/DTOctopiaNeue-Regular.otf, app/layout.tsx, app/globals.css, components/landing/IntroHero.tsx, docs/v2/brand.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none (`next/font/local` ships with Next.js)
**Manual steps:** copy `~/Library/Fonts/DTOctopiaNeue-Regular.otf` into `app/fonts/` before the session; if the download came with an OFL text file, put it next to the font as `app/fonts/OFL-OctopiaNeue.txt`.
**Stop and ask if:** the font file is not in `app/fonts/`; the headline at 76px overlaps the map or the scroll cue at 1440x900 or 1024x768; any other `h1` or heading would change.

**Acceptance:**
- At 1440x900 the settled hero shows "Better connections." in charcoal and "Better content." in dark terracotta, both in Octopia Neue, with no eyebrow above; nothing overlaps the map or the scroll cue.
- At 360px the phone hero shows each headline line on one line in Octopia Neue, with no horizontal scroll.
- "Skip intro", a repeat visit and reduced motion still show the final frame straight away.
- Network tab: the Octopia font loads only once, from this site; other pages' headings are still Plus Jakarta Sans.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `J.13 Hero headline in Octopia Neue — next/font/local font-hero, accent-ink second line, eyebrow removed, brand.md Display row`
**Out of scope:** other headings, button styles, new animations, the landing sections below the hero.
