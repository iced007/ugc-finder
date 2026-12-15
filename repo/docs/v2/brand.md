# JORA brand guidelines

Colours, type, logo and copy rules for every screen, email and post. Tasks that build them are in `docs/v2/tasks/brand-jora.md`. Tokens live in `app/globals.css` (`@theme`); use the token names below, never raw hex values in components.

## Brand overview

- **Name:** JORA, said JO-RA. Bengali: জোড়া, "a pair": joining two things, bringing people together.
- **What it is:** a marketplace that connects Bangladeshi brands with UGC creators. Creators show their work, set prices and get paid opportunities. Brands find creators, write briefs and hire them. Both sides work through structured orders with a clear approval and payment flow.
- **Positioning:** JORA brings brands and creators together and makes their collaborations easier, safer to run and more reliable.
- **Tagline:** Better connections. Better content.
- **Supporting lines:** "Where brands meet creators." · "Good collaborations start here." · "Create together. Grow together." · "Making creator collaborations easier."

## Personality

| JORA is | JORA is not |
| --- | --- |
| Friendly and approachable | A corporate banking app |
| Modern and digitally native | A generic influencer agency |
| Trustworthy and dependable | A childish social app |
| Simple and intuitive | A crypto or Web3 startup |
| Warm and human | Luxurious or exclusive |
| Locally relevant, without traditional or stereotyped motifs | Visually noisy or very colourful |

It speaks to young Bangladeshi creators and small-to-medium businesses, and should look credible enough to grow into a larger technology company.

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
- One navy (`primary`) button per view, for the most urgent action. Other actions in that view are `secondary` (white with an `ink-soft` border).
- Pink means Live in kantha sections. Live is a `live` on `live-soft` pill with a dot that pulses (`live_period` reads "Live"), and the pulse stops under `prefers-reduced-motion`. Nothing else in them is pink, except the record dot in the logo. Never a badge, an error or a button.
- Every order and waiting item is a link: either the whole row with a chevron on the right, or the title as a link next to its action button. Both show a hover ground (`canvas`, only under `@media (hover: hover)`) and the navy focus ring.
- Dates read "11 Dec 2026", never `11/12/2026`.
- Button variants: `primary` (navy, the one main action), `secondary` (white with an `ink-soft` border), `ghost` (text only, `primary-soft` on hover, for low-priority actions such as Back or Show more) and `danger` (`danger` fill, white text, for cancel, delete, decline and dispute).
- A button that saves or sends shows `loading` while it works: the label hides but keeps its width, a spinner in the text colour takes its place, and the button is busy and cannot be pressed again.
- An arrow is only for a primary call to action that takes the user somewhere new (landing page, header), never for a form submit.
- Focus: a 2px navy (`primary`) outline on every focusable element, for keyboard focus only (`:focus-visible`). It grows from a 0 to a 3px offset in 120ms. Custom radio cards show it with `label:has(input:focus-visible)`.
- No gradients, glassmorphism or extra colours without a written reason in this file.

### Status tones

Every status shows a readable label in a pill. Colour supports the label; it never replaces it.

| Tone | Means | Text | Ground | Contrast |
| --- | --- | --- | --- | --- |
| `neutral` | Pending, not started | `ink-soft` `#5E625A` | `neutral-soft` `#ECE7DD` | 5.1:1 |
| `progress` | In progress | `info` `#2A5DA8` | `info-soft` `#E2EAF6` | 5.4:1 |
| `done` | Approved, completed, paid | `success` `#2F6B47` | `success-soft` `#E1EEE4` | 5.3:1 |
| `attention` | Waiting on someone, needs action | `pending` `#8A4B08` | `pending-soft` `#F6E7C8` | 5.6:1 |
| `stopped` | Rejected, declined, cancelled, refunded, disputed | `danger` `#A1251B` | `danger-soft` `#F6DCD7` | 5.8:1 |

The status-to-tone map lives in `lib/orderStatus.ts` (`STATUS_TONES`, task J.3).

## Typography

Two families: Plus Jakarta Sans and Inter. Bangla falls through to Hind Siliguri in every stack, because none covers Bengali script; never set Bangla below `body` size or under line height 1.6.

| Style | Family | Size / line height | Weight | Use |
| --- | --- | --- | --- | --- |
| Display | Plus Jakarta Sans | 56px / 1.0 (36px on phones) | 800 | Rickshaw heroes only; `letter-spacing: -0.03em`; one accent phrase in `pink-light` |
| H1 | Plus Jakarta Sans | 40px / 1.1 (32px on phones) | 700 | Page titles |
| H2 | Plus Jakarta Sans | 30px / 1.15 (24px on phones) | 700 | Section titles |
| H3 | Plus Jakarta Sans | 20px / 1.3 | 700 | Card and panel titles |
| Lead | Inter | 18px / 1.6 | 400 | Intro paragraphs, `ink-soft` |
| Body | Inter | 16px / 1.6 | 400 | Default text and form inputs |
| Label | Inter | 14px / 1.45 | 500 | Field labels, nav, helper and error text |
| Caption | Inter | 12px / 1.35 | 500 (600 in status pills) | Badges, timestamps |
| Button | Inter | 16px / 1.5 | 600 | Button labels (14px in small buttons) |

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

## Logo

- **Wordmark:** `Jora`, drawn as SVG paths, never typed in a font. The **J** and **r** are outlined from Urbanist 900: the J has a slanted top and a tapered hook, and the r rises from one rounded shoulder. The **a** is outlined from Bricolage Grotesque 800, with its foot removed and its lower bowl opened up. Both fonts are under the SIL Open Font License, which allows their outlines in a logo. The **o** is a vertical 9:16 phone screen, outlined in the wordmark colour, with a pink (`live`) record dot on every ground: creators make content on their phones, and JORA is where that starts.
- **Versions** (task J.1, in `public/logo/`): `jora-wordmark.svg` (`ink` on light grounds), `jora-wordmark-dark.svg` (`canvas` letters on `primary` or `ink`), `jora-mono.svg` (everything in `currentColor`, record dot included), `jora-icon.svg` (the phone alone, `canvas` outline and `live` dot on a dark `ink` square (`night` in `brand_v2.md`) with 22% corner radius), and `app/icon.svg` as the favicon (the same icon without the speaker slot, drawn larger so it reads at 16px). In code, use `components/ui/Logo.tsx`.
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

The landing intro's speech bubbles are the one place JORA is not the speaker: they are brands and creators talking, so they use lowercase texting style and Gen Z slang ("say less", "no cap", "lowkey perfect for my page fr"). Still no emoji, and every name and handle in them is made up.

| Where | Line |
| --- | --- |
| Landing headline | Your brand, live on a creator's page. |
| Landing supporting text | Discover creators, collaborate on content and grow your brand. JORA makes every collaboration simpler. |
| Creator-facing | Your content deserves opportunities. |
| Brand-facing | Find the right creators for your next campaign. |
| Trust | Clear expectations. Fair collaboration. Transparent payments. |

## Payments are simulated

Payments in this project are simulated with a ledger table. No screen, email or post may say that money is held in escrow, safe, safeguarded, protected, guaranteed or transferred.

- Money waiting in an order reads **"On hold for this order"** ("On hold now" in admin totals).
- **"Held by JORA"** and **"JORA holds it"** are also allowed. Still never "escrow", "safe", "protected" or "guaranteed".
- Every screen that shows a payment amount to a brand or creator also shows `SIMULATED_PAYMENT_NOTE` from `lib/orderStatus.ts`: "Test mode: payments are simulated and no real money moves."
- Internal status keys such as `paid_in_escrow` stay as they are; only visible copy follows this rule.
- Change this section only when real payment processing exists and has been reviewed.
