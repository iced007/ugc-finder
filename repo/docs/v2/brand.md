# JORA brand guidelines

Colours, type, logo and copy rules for every screen, email and post. This file holds the adopted brand v2 (the record dot), built by `docs/v2/tasks/design-v2.md` and `docs/v2/tasks/landing-v2.md` on top of `docs/v2/tasks/brand-jora.md`. Tokens live in `app/globals.css` (`@theme`); use the token names below, never raw hex values in components.

## Brand overview

- **Name:** JORA, said JO-RA. Bengali: জোড়া, "a pair": joining two things, bringing people together.
- **What it is:** a marketplace that connects Bangladeshi brands with UGC creators. Creators show their work, set prices and get paid opportunities. Brands find creators, write briefs and hire them. Both sides work through structured orders with a clear approval and payment flow.
- **Positioning:** JORA brings brands and creators together and makes their collaborations easier, safer to run and more reliable.
- **Tagline:** Better connections. Better content.
- **Supporting lines:** "Where brands meet creators." · "Good collaborations start here." · "Create together. Grow together." · "Making creator collaborations easier."

## The idea

JORA is জোড়া, "a pair": a brand and a creator joined so that a post goes live. The brand's one signature is the **record dot** from the logo: the "o" in the wordmark is a phone, and its dot is a camera's recording light. The dot means one thing everywhere: *this is live*.

The brand has two styles, taken from two Bangladeshi crafts. Both share the same ink, ground, type and logo, so they read as one brand.

- **Rickshaw (loud):** an indigo-night ground, hot pink and marigold, like the painted back of a Dhaka rickshaw. Used where JORA introduces itself.
- **Kantha (quiet):** navy and ink on a light ground, calm and plain. Used where people work, decide and pay. Kantha gives this style its calm colours only: there is no stitching anywhere in the brand.

## Personality

| JORA is | JORA is not |
| --- | --- |
| Friendly and approachable | A corporate banking app |
| Modern and digitally native | A generic influencer agency |
| Trustworthy and dependable | A childish social app |
| Simple and intuitive | A crypto or Web3 startup |
| Warm and human | Luxurious or exclusive |
| Locally rooted: rickshaw colours, Bangla where it matters, Bangladeshi brands and creators in every example | Folk decoration for its own sake: no paisley, no rickshaw clip art, no alpana borders, no stitched or textile effects |
| Loud in one place per page, on public pages only | Noisy or colourful while someone is filling a form, approving work or paying |

It speaks to young Bangladeshi creators and small-to-medium businesses, and should look credible enough to grow into a larger technology company.

## Which style, where

| Style | Screens | Why |
| --- | --- | --- |
| Rickshaw | Landing hero, the landing page's footer, sign-up and sign-in, the matched screen, social posts | First impressions and celebrations, where people should feel something |
| Kantha | Every app screen: home pages, briefs, campaigns, orders, the order tracker, chat, earnings, payouts, profile, settings, admin | Work and money, where people need calm and trust |

A screen uses one style. The landing page is the one exception: it opens on rickshaw (the hero), explains itself in kantha (How it works, "Your money waits for the post" and the final sign-up section on `sand`), and closes on rickshaw (the footer). Sign-up, sign-in and the matched screen are not restyled yet.

## Colour

Calm and light: an off-white ground, white working surfaces, indigo-black text, navy for actions and the user's place, and pink only for Live. Do not use the colours equally. Contrast is against `canvas` unless stated.

| Token | Hex | Role | Contrast |
| --- | --- | --- | --- |
| `canvas` | `#FAF8F5` | Page ground, marketing and app | — |
| `sand` | `#F3EFEA` | Alternate band on marketing pages | — |
| `paper`, `card` | `#FFFFFF` | Cards, fields, dashboard surfaces, sidebar | — |
| `ink` | `#1B1A33` | Indigo-black, primary text | 15.9:1 (16.9:1 on white) |
| `ink-soft` | `#5B5870` | Secondary text, labels, helper text, secondary button borders | 6.4:1 (6.8:1 on white) |
| `muted` | `#7A778C` | Placeholders, disabled text, text 18px and up only; the ring of a step still to come | 4.1:1 (4.3:1 on white) |
| `line` | `#E7E2DC` | Card borders and dividers only, never the edge of a control | — |
| `primary` | `#24366B` | Navy: the main button, active nav, links, focus rings, notification badges | 10.9:1; white on it 11.6:1 |
| `primary-soft` | `#E6EAF4` | Selected rows and choice cards, active nav ground, brand avatars | `primary` text on it 9.6:1 |
| `accent` | `#24366B` | Navy-family value for existing `accent` uses: logo, large numerals, icons, decorative marks | 10.9:1 |
| `accent-ink` | `#24366B` | Navy-family value for existing `accent-ink` uses: small accent text, links | 10.9:1 (11.6:1 on white) |
| `accent-soft` | `#E6EAF4` | Navy tint, text selection | `ink` text on it 14.0:1 |
| `highlight` | `#F0C879` | Soft yellow, sparingly: "New" markers, at most one underline per page | `ink` on it 10.7:1 |
| `live` | `#C2185B` | Pink: Live and the logo's record dot, nothing else | 5.5:1; white on it 5.9:1 |
| `live-soft` | `#F8E1EA` | The Live pill's ground | `live` text on it 4.7:1 |
| `field` | `#7A778C` | Field and radio-card borders | 4.1:1 (4.3:1 on white) |
| `thread` | `#B3261E` | The done order steps in the order tracker, nothing else | 6.2:1 (6.5:1 on white) |
| `night` | `#1B1A33` | Rickshaw only: full-bleed ground of rickshaw sections (the same value as `ink`) | `canvas` text on it 15.9:1 |
| `pink-light` | `#F48FB1` | Rickshaw only: accent words in headings on `night`, creator chat bubbles | 7.6:1 on `night`; `ink` on it 7.6:1 |
| `marigold` | `#F2B705` | Rickshaw only: the main button on `night`, brand pins and the match threads on the map | `ink` on it 9.3:1; never as text on light grounds |

Rules:

- `night`, `pink-light` and `marigold` are rickshaw colours. They appear only on rickshaw sections: the landing hero and the footer. The final sign-up section above the footer is kantha on `sand`, with white cards, a `primary` button and a `secondary` button, so the footer stands apart from it. Every other section and screen is kantha (the calm colours above). On rickshaw sections the map is also filled with the `live` value `#C2185B`, as decoration only (2.9:1 on `night`).
- The off-white grounds (`canvas`, `sand`) carry the marketing site. White (`card`) carries dashboards and anything you fill in or act on.
- One main button per view, for the most urgent action (Review draft, Add post link, Pay now when it has the least time left). It is navy (`primary`) with white text in kantha sections and `marigold` with `ink` text on `night`. Other actions in that view are `secondary`: white with an `ink-soft` border, or a `canvas` outline on `night`.
- Form controls are visible: field and choice borders are `field`, never `line`.
- Nothing is shown by colour alone: every status has a text label.
- Errors and destructive actions use the `danger` tone, always as a labelled pill or a labelled button, never `thread` red or `live` pink.
- Pink means Live in kantha sections. Live is a `live` on `live-soft` pill with a dot that pulses (`live_period` reads "Live"), and the pulse stops under `prefers-reduced-motion`. Nothing else in them is pink, except the record dot in the logo. Never a badge, an error or a button.
- Every order and waiting item is a link: either the whole row with a chevron on the right, or the title as a link next to its action button. Both show a hover ground (`canvas`, only under `@media (hover: hover)`) and the navy focus ring.
- Dates read "11 Dec 2026", never `11/12/2026`.
- Button variants: `primary` (navy, the one main action), `secondary` (white with an `ink-soft` border), `ghost` (text only, `primary-soft` on hover, for low-priority actions such as Back or Show more) and `danger` (`danger` fill, white text, for cancel, delete, decline and dispute).
- A button that saves or sends shows `loading` while it works: the label hides but keeps its width, a spinner in the text colour takes its place, and the button is busy and cannot be pressed again.
- An arrow is only for a primary call to action that takes the user somewhere new (landing page, header), never for a form submit.
- Focus: a 2px navy (`primary`) outline on every focusable element, for keyboard focus only (`:focus-visible`). It grows from a 0 to a 3px offset in 120ms. Custom radio cards show it with `label:has(input:focus-visible)`.
- No gradients, glassmorphism or extra colours without a written reason in this file.
- **Exception, the iOS app:** the tab bar, the navigation bar and pull-down menus use the system's Liquid Glass (iOS 26), because that is how native bars look and move on iPhone. Glass is for that system chrome only: cards, sheets, fields and anything holding money or status stay solid `card` white. The colours on glass are unchanged: the active tab is `primary` navy with a navy-tinted lens. The website keeps no glass.
- No dark mode for now. The site is light only; rickshaw sections are dark by design, not by appearance setting.

### Status tones

Every status shows a readable label in a pill. Colour supports the label; it never replaces it.

| Tone | Means | Text | Ground | Contrast |
| --- | --- | --- | --- | --- |
| `neutral` | Pending, not started | `ink-soft` `#5E625A` | `neutral-soft` `#ECE7DD` | 5.1:1 |
| `progress` | In progress | `info` `#2A5DA8` | `info-soft` `#E2EAF6` | 5.4:1 |
| `done` | Approved, completed, paid | `success` `#2F6B47` | `success-soft` `#E1EEE4` | 5.3:1 |
| `attention` | Waiting on someone, needs action | `pending` `#8A4B08` | `pending-soft` `#F6E7C8` | 5.6:1 |
| `stopped` | Rejected, declined, cancelled, refunded, disputed | `danger` `#A1251B` | `danger-soft` `#F6DCD7` | 5.8:1 |

The status-to-tone map lives in `lib/orderStatus.ts` (`STATUS_TONES`, task J.3). Statuses are in sentence case, one name per state.

### The record dot

The dot is the brand's one signature. It appears:

1. **In the logo:** the dot in the wordmark's "o", `live` pink on every ground.
2. **As Live:** an 8px `live` dot inside the Live pill (`live` text on `live-soft`). It pulses slowly (2s, like a recording light), the only repeating motion in the app.
3. **In the landing intro:** the logo's dot blinks, the camera pushes into it, and it opens into the map.
4. **As the match:** on the map, a brand's dot and a creator's dot merge into one, marked "জোড়া হলো · Matched".

It never decorates: no dot bullets, no dot patterns, no dots on buttons.

### Trackers and steps

Order and payment trackers (`components/orders/OrderProgress.tsx`, the landing tracker) are a column of 16px dots joined by a 2px `line` hairline. No dashes or stitches.

- A step that has happened is a solid dot: `thread` red for order steps (Hired, Draft approved, Posted), `success` green for payment steps, so money keeps its status colour.
- A step still to come is a white dot with a 2px `field` ring and `ink-soft` text.
- Every step has a text label and a date or amount ("Hired · 2 Dec", "First part paid ৳3,600", "The rest · in 9 days"), plus hidden "Done" or "Coming up" text for screen readers.
- Payment names are always "First part" and "The rest", on every screen.
- On the landing page only, step dots fill as the reader scrolls past them (see the third motion exception) and show no amounts. In the app they are drawn filled.

## Typography

Two families: Plus Jakarta Sans and Inter. Bangla falls through to Hind Siliguri in every stack, because none covers Bengali script; never set Bangla below `body` size or under line height 1.6.

| Style | Family | Size / line height | Weight | Use |
| --- | --- | --- | --- | --- |
| Display | Plus Jakarta Sans | 56px / 1.0 (36px on phones) | 800 | Rickshaw heroes only; `letter-spacing: -0.03em`; one accent phrase in `pink-light` |
| Section heading | Plus Jakarta Sans | 40px / 1.1 (30px on phones) | 800 | Landing section headings (How it works, the tracker, the sign-up section) |
| H1 | Plus Jakarta Sans | 40px / 1.1 (32px on phones) | 700 | Page titles |
| H2 | Plus Jakarta Sans | 30px / 1.15 (24px on phones) | 700 | Section titles |
| H3 | Plus Jakarta Sans | 20px / 1.3 | 700 | Card and panel titles |
| Lead | Inter | 18px / 1.6 | 400 | Intro paragraphs, `ink-soft` |
| Body | Inter | 16px / 1.6 | 400 | Default text and form inputs |
| Label | Inter | 14px / 1.45 | 500 | Field labels, nav, helper and error text |
| Caption | Inter | 12px / 1.35 | 500 (600 in status pills) | Badges, timestamps |
| Button | Inter | 16px / 1.5 | 600 | Button labels (14px in small buttons) |
| Bangla | Hind Siliguri | At least 16px / at least 1.6 | 700 for labels | The match label and Bangla copy |

Octopia Neue is no longer used on the page.

Headings use `letter-spacing: -0.02em` (Display `-0.03em`) and `text-wrap: balance`. Money is `৳` plus `Intl.NumberFormat("en-BD")` in Inter with `tabular-nums`, integer taka, no decimals. No `font-stretch`, no mono font.

## Shape, spacing and depth

- **Radius:** `--radius-control` 10px (buttons, fields), `--radius-card` 16px (cards, panels, dialogs). Pills (`rounded-full`) for status chips only.
- **Spacing:** Tailwind's 4px scale. Page gutter 20px on phones, 32px from 640px; content max width 1152px; sections 64px top and bottom on phones, 96px from 640px; card padding 16px on phones, 24px from 640px.
- **Shadow:** three. `--shadow-card: 0 1px 2px rgb(37 41 37 / 0.05), 0 8px 24px -12px rgb(37 41 37 / 0.12)`, for white cards raised on cream; dashboards use `line` borders instead. `--shadow-lift: 0 6px 16px -8px rgb(37 41 37 / 0.35)`, only under a hovered button. `--shadow-raise: 0 1px 2px rgb(37 41 37 / 0.05), 0 14px 28px -14px rgb(37 41 37 / 0.28)`, only under a hovered card that is a link.
- **Tap targets:** at least 44px; primary calls to action 48px. Usable at 360px with no horizontal scroll.
- **Motion feel:** subtle and quick. Hover and press take 200ms, and the arrow swap takes 380ms, eased with `cubic-bezier(.25,1,.5,1)` (fast start, soft settle). Animate only `transform`, `opacity`, colours and `box-shadow`, never size or position, so it stays smooth on slow phones.
- **Buttons move:** on hover a button lifts 1px with `--shadow-lift`; on press it settles and shrinks to 98% (80ms). Ghost and disabled buttons never lift. A primary call to action with an arrow swaps it on hover: the arrow on the right slips away (130ms), the label glides 24px right (380ms, starting 70ms in) and a new arrow arrives on the left (380ms, starting 110ms in); leaving reverses it. These delays keep label and arrow apart on every frame. The focus ring grows out in 120ms (see Rules under Colour).
- **Where motion happens:** hover effects only on devices that can hover (`@media (hover: hover)`), so a tap never leaves a button stuck; press feedback everywhere. Nothing animates on scroll except the second and third exceptions below.
- **Reduced motion:** under `prefers-reduced-motion` everything rests: nothing moves, the arrow stays on the right, and a loading spinner shows as a still ring next to `aria-busy`.
- **One exception, the landing intro** (`components/landing/IntroHero.tsx`), played in rickshaw colours, about 12 seconds:
  1. The logo's record dot blinks twice.
  2. The camera pushes into the logo's phone.
  3. The dot opens into the pink map.
  4. Brands post gigs, and creators type and reply.
  5. Everything except one brand and one creator fades.
  6. The creator's dot glides into the brand's dot and they merge, the two threads draw in, and "জোড়া হলো · Matched" appears.
  7. The map settles to the right and the headline, lead and buttons rise in.
- **Intro rules:** the header is visible from the first frame. "Skip intro" stays until the hero is up, and any scroll or swipe skips to the final frame. It plays once per browser session. A repeat visit and `prefers-reduced-motion` show the final frame straight away. After it settles, nothing keeps moving except the Live pill: pin pulses stop and the scroll arrow rests.
- **The map:** `public/map/bangladesh.svg`, decoration for screen readers (`aria-hidden`); its bubbles are real text. It is filled pink with no border, on `night`. Brand pins are 18px `marigold` dots with a 3px `night` ring; creator pins are 10px `canvas` dots. Brand bubbles are white cards with a navy avatar and a navy "Brand" tag; creator bubbles are `pink-light` with an `ink` avatar and a "Creator" tag. Each bubble has its own ground, so its text never sits on the map.
- **The match:** two solid `marigold` threads (2.5px, round ends, no dashes) draw from the brand's bubble and the creator's bubble and meet at the "জোড়া হলো · Matched" label. They are the only threads in the brand.
- **Second exception, "How it works" on the landing page** (`components/landing/HowStory.tsx`): from 1024px the picture changes with the reader's scroll, with a 0.3 second opacity fade and nothing else. Each step has a circle instead of a number: its navy ring draws round as the reader scrolls through that step (scroll sets it directly, no timer), then the circle fills and a white tick fades in (200ms). Scrolling back empties it. It never takes over or slows the scroll. Smaller or short screens show cards instead, and each card's circle draws round and ticks as it rises from 80% to 40% of the screen. Under `prefers-reduced-motion` the cards stay still with empty circles. Nothing else animates in on scroll.
- **Third exception, the landing tracker** ("Your money waits for the post"): its dots fill when it reaches 60% of the viewport. Under `prefers-reduced-motion` they show filled.

## App layout

- **Desktop (768px and up):** a white sidebar with the logo, "Brand account" or "Creator account", the navigation and the account name. A notification bell sits top right with a navy (`primary`) badge. Sign out is on the Profile page.
- **Phones (below 768px):** a bottom tab bar of five destinations and no More menu.
  - **Brand:** Home, Briefs, Campaigns, Creators, Profile.
  - **Creator:** Home, Orders, Campaigns, Samples, Profile. Earnings is reached from the Home earnings card and the desktop sidebar.
  - The admin bar is unchanged.
- **Home pages** lead with what needs the user ("N orders need you"), most urgent first, each with its one action. A side column shows money ("Your money" for brands, "Your earnings" for creators) and what is waiting on the other side.
- **Lists:** every order, brief and waiting item is a link (see the row rule under Colour). Only an item that needs action gets a button.

## Logo

- **Wordmark:** `Jora`, drawn as SVG paths, never typed in a font. The **J** and **r** are outlined from Urbanist 900: the J has a slanted top and a tapered hook, and the r rises from one rounded shoulder. The **a** is outlined from Bricolage Grotesque 800, with its foot removed and its lower bowl opened up. Both fonts are under the SIL Open Font License, which allows their outlines in a logo. The **o** is a vertical 9:16 phone screen, outlined in the wordmark colour, with a pink (`live`) record dot on every ground: creators make content on their phones, and JORA is where that starts.
- **Versions** (task J.1, in `public/logo/`): `jora-wordmark.svg` (`ink` on light grounds), `jora-wordmark-dark.svg` (`canvas` letters on `primary` or `ink`), `jora-mono.svg` (everything in `currentColor`, record dot included), `jora-icon.svg` (the phone alone, `canvas` outline and `live` dot on a `night` square with 22% corner radius), and `app/icon.svg` as the favicon (the same icon without the speaker slot, drawn larger so it reads at 16px). In code, use `components/ui/Logo.tsx`.
- **Once per screen:** in the header or the sidebar. App page headers show the page title, not the logo again.
- **জোড়া is never the logo.** It appears as a word, mainly on the match label "জোড়া হলো" (16px, Hind Siliguri 700, with "Matched" beside it).
- **Clear space:** at least the height of the phone on every side.
- **Minimum size:** wordmark 72px wide, icon 16px.

| Do | Don't |
| --- | --- |
| Use the supplied SVGs or the `Logo` component | Retype "jora" or "JORA" in a font as the logo |
| Use the dark version on `primary` or `ink` | Put the light version on dark grounds or photos |
| Use the icon in tight spaces (favicon, avatar, nav rail) | Stretch, rotate, outline or add shadows or gradients |
| Keep the record dot `live` pink in colour versions | Recolour the dot, or fill or redraw the phone |
| Use the mono version for one-colour print | Add interlocking rings, chain links, speech bubbles or handshakes |

In running text the name is written **JORA**.

## Voice

JORA speaks like a helpful, trustworthy partner: simple, direct, friendly, confident and human. Sentence case everywhere; no exclamation marks, no emoji, no jargon or buzzwords, no aggressive sales lines, no exaggerated promises. Address the reader as "you"; the product is "we" only when it acts. Buttons start with a verb ("Find creators", "Send brief"), except the role choice ("I'm a brand", "I'm a creator").

The landing intro's speech bubbles are the one place JORA is not the speaker: they are brands and creators talking, so they use lowercase texting style and Gen Z slang ("say less", "no cap", "lowkey perfect for my page fr"). Still no emoji, and every name and handle in them is made up. The same rules apply to the map bubbles.

The match is the one moment the brand speaks Bangla: "জোড়া হলো" with "Matched" next to it for people who don't read Bangla.

Payment copy never says a payment waits for the brand to confirm. The first part is paid after the report window, and the rest when the live period ends. Creator earnings say "Paid to you, ready to withdraw" and "Still to come".

| Where | Line |
| --- | --- |
| Landing headline | Your brand, live on a creator's page. |
| Landing supporting text | Discover creators, collaborate on content and grow your brand. JORA makes every collaboration simpler. |
| Creator-facing | Your content deserves opportunities. |
| Brand-facing | Find the right creators for your next campaign. |
| Trust | Clear expectations. Fair collaboration. Transparent payments. |

## Payments are simulated

Checkout goes through the SSLCommerz sandbox page, and everything after the hold is simulated with a ledger table. No real money moves at any point. No screen, email or post may say that money is held in escrow, safe, safeguarded, protected, guaranteed or transferred.

- Money waiting in an order reads **"On hold for this order"** ("On hold now" in admin totals).
- **"Held by JORA"** and **"JORA holds it"** are also allowed. Still never "escrow", "safe", "protected" or "guaranteed".
- Every screen that shows a payment amount to a brand or creator also shows `SIMULATED_PAYMENT_NOTE` from `lib/orderStatus.ts`: "Test mode: payments are simulated and no real money moves."
- Internal status keys such as `paid_in_escrow` stay as they are; only visible copy follows this rule.
- The landing page shows no money amounts.
- Change this section only when real payment processing exists and has been reviewed.
