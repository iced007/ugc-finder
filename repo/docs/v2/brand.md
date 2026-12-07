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

Warm minimalism: cream grounds, white working surfaces, charcoal text, forest green for action and trust, terracotta as the recognisable mark. Do not use the colours equally. Contrast is against `canvas` unless stated.

| Token | Hex | Role | Contrast |
| --- | --- | --- | --- |
| `canvas` | `#F5F1E9` | Warm cream page ground, marketing and app | — |
| `sand` | `#EDE6D9` | Alternate cream band on marketing pages | — |
| `paper`, `card` | `#FFFFFF` | Cards, fields, dashboard surfaces | — |
| `ink` | `#252925` | Charcoal, primary text | 13.1:1 |
| `ink-soft` | `#5E625A` | Secondary text, labels, helper text | 5.5:1 (6.2:1 on white) |
| `muted` | `#777B73` | Placeholders, disabled text, text 18px and up only | 3.8:1 |
| `line` | `#E3DDD1` | Hairline borders | — |
| `primary` | `#263C32` | Forest green: primary buttons, active nav, trust moments | White on it 11.8:1 |
| `primary-soft` | `#E3EAE5` | Selected rows, active nav ground | `primary` text on it 9.7:1 |
| `accent` | `#D47752` | Terracotta: logo, numerals 24px and up, icons, decorative marks | 2.8:1: never text under 24px, never white text on it (3.2:1), never the only sign of a state |
| `accent-ink` | `#A4502F` | Terracotta text under 24px, links, the focus ring | 4.95:1 (5.6:1 on white) |
| `accent-soft` | `#F8E3D9` | Terracotta tint, text selection | `ink` text on it |
| `highlight` | `#F0C879` | Soft yellow, sparingly: "New" markers, at most one underline per page | `ink` on it 9.3:1 |

Rules:

- Cream (`canvas`, `sand`) carries the marketing site. White (`card`) carries dashboards and anything you fill in or act on.
- One primary (forest) button per view area. Secondary actions are white with a `line` border.
- Button variants: `primary` (forest, the one main action), `secondary` (white with a `line` border), `ghost` (text only, `primary-soft` on hover, for low-priority actions such as Back or Show more) and `danger` (`danger` fill, white text, for cancel, delete, decline and dispute).
- A button that saves or sends shows `loading` while it works: the label hides but keeps its width, a spinner in the text colour takes its place, and the button is busy and cannot be pressed again.
- An arrow is only for a primary call to action that takes the user somewhere new (landing page, header), never for a form submit.
- Focus: a 2px `accent-ink` outline on every focusable element, for keyboard focus only (`:focus-visible`). It grows from a 0 to a 3px offset in 120ms.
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

Two families, plus Octopia Neue for the landing hero headline. Bangla falls through to Hind Siliguri in every stack, because none covers Bengali script; never set Bangla below `body` size or under line height 1.6.

| Style | Family | Size / line height | Weight | Use |
| --- | --- | --- | --- | --- |
| Display | Octopia Neue | 76px / 0.98 (48px on phones) | 400 | Landing hero headline only; second line `accent-ink` |
| H1 | Plus Jakarta Sans | 40px / 1.1 (32px on phones) | 700 | Page titles |
| H2 | Plus Jakarta Sans | 30px / 1.15 (24px on phones) | 700 | Section titles |
| H3 | Plus Jakarta Sans | 20px / 1.3 | 700 | Card and panel titles |
| Lead | Inter | 18px / 1.6 | 400 | Intro paragraphs, `ink-soft` |
| Body | Inter | 16px / 1.6 | 400 | Default text and form inputs |
| Label | Inter | 14px / 1.45 | 500 | Field labels, nav, helper and error text |
| Caption | Inter | 12px / 1.35 | 500 (600 in status pills) | Badges, timestamps |
| Button | Inter | 16px / 1.5 | 600 | Button labels (14px in small buttons) |

Octopia Neue is by Death of Typography, under the SIL Open Font License: credit "Octopia Neue by Death of Typography" wherever font credits are listed, and never use it below 40px or for Bangla.

Headings use `letter-spacing: -0.02em` and `text-wrap: balance`. Money is `৳` plus `Intl.NumberFormat("en-BD")` in Inter with `tabular-nums`, integer taka, no decimals. No `font-stretch`, no mono font.

## Shape, spacing and depth

- **Radius:** `--radius-control` 10px (buttons, fields), `--radius-card` 16px (cards, panels, dialogs). Pills (`rounded-full`) for status chips only.
- **Spacing:** Tailwind's 4px scale. Page gutter 20px on phones, 32px from 640px; content max width 1152px; sections 64px top and bottom on phones, 96px from 640px; card padding 16px on phones, 24px from 640px.
- **Shadow:** three. `--shadow-card: 0 1px 2px rgb(37 41 37 / 0.05), 0 8px 24px -12px rgb(37 41 37 / 0.12)`, for white cards raised on cream; dashboards use `line` borders instead. `--shadow-lift: 0 6px 16px -8px rgb(37 41 37 / 0.35)`, only under a hovered button. `--shadow-raise: 0 1px 2px rgb(37 41 37 / 0.05), 0 14px 28px -14px rgb(37 41 37 / 0.28)`, only under a hovered card that is a link.
- **Tap targets:** at least 44px; primary calls to action 48px. Usable at 360px with no horizontal scroll.
- **Motion feel:** subtle and quick. Hover and press take 200ms, and the arrow swap takes 380ms, eased with `cubic-bezier(.25,1,.5,1)` (fast start, soft settle). Animate only `transform`, `opacity`, colours and `box-shadow`, never size or position, so it stays smooth on slow phones.
- **Buttons move:** on hover a button lifts 1px with `--shadow-lift`; on press it settles and shrinks to 98% (80ms). Ghost and disabled buttons never lift. A primary call to action with an arrow swaps it on hover: the arrow on the right slips away (130ms), the label glides 24px right (380ms, starting 70ms in) and a new arrow arrives on the left (380ms, starting 110ms in); leaving reverses it. These delays keep label and arrow apart on every frame. The focus ring grows out in 120ms (see Rules under Colour).
- **Where motion happens:** hover effects only on devices that can hover (`@media (hover: hover)`), so a tap never leaves a button stuck; press feedback everywhere. Nothing animates on scroll except the two exceptions below.
- **Reduced motion:** under `prefers-reduced-motion` everything rests: nothing moves, the arrow stays on the right, and a loading spinner shows as a still ring next to `aria-busy`.
- **One exception, the landing intro** (`components/landing/IntroHero.tsx`): the record dot blinks, the camera pushes into it, the dot opens into a map of Bangladesh, brands post gigs and creators reply in speech bubbles, then it settles into the hero (map on the right, headline on the left, a scroll cue). About 13 seconds, once per browser session, with a "Skip intro" button. Skipping, a repeat visit and `prefers-reduced-motion` all show the final frame straight away.
- **Second exception, "How it works" on the landing page** (`components/landing/HowStory.tsx`): from 1024px the picture changes with the reader's scroll, with a 0.3 second opacity fade and nothing else. It never takes over or slows the scroll. Smaller or short screens and `prefers-reduced-motion` show still cards. Nothing else animates in on scroll.

## Logo

- **Wordmark:** `Jora`, drawn as SVG paths, never typed in a font. The **J** and **r** are outlined from Urbanist 900: the J has a slanted top and a tapered hook, and the r rises from one rounded shoulder. The **a** is outlined from Bricolage Grotesque 800, with its foot removed and its lower bowl opened up. Both fonts are under the SIL Open Font License, which allows their outlines in a logo. The **o** is a vertical 9:16 phone screen, outlined in the wordmark colour, with a terracotta (`accent`) record dot: creators make content on their phones, and JORA is where that starts.
- **Versions** (task J.1, in `public/logo/`): `jora-wordmark.svg` (`ink` on light grounds), `jora-wordmark-dark.svg` (`canvas` letters on `primary` or `ink`), `jora-mono.svg` (everything in `currentColor`, record dot included), `jora-icon.svg` (the phone alone, cream outline and terracotta dot on a `primary` square with 22% corner radius), and `app/icon.svg` as the favicon (the same icon without the speaker slot, drawn larger so it reads at 16px). In code, use `components/ui/Logo.tsx`.
- **Clear space:** at least the height of the phone on every side.
- **Minimum size:** wordmark 72px wide, icon 16px.

| Do | Don't |
| --- | --- |
| Use the supplied SVGs or the `Logo` component | Retype "jora" or "JORA" in a font as the logo |
| Use the dark version on `primary` or `ink` | Put the light version on dark grounds or photos |
| Use the icon in tight spaces (favicon, avatar, nav rail) | Stretch, rotate, outline or add shadows or gradients |
| Keep the record dot terracotta in colour versions | Recolour the dot, or fill or redraw the phone |
| Use the mono version for one-colour print | Add interlocking rings, chain links, speech bubbles or handshakes |

In running text the name is written **JORA**.

## Voice

JORA speaks like a helpful, trustworthy partner: simple, direct, friendly, confident and human. Sentence case everywhere; no exclamation marks, no emoji, no jargon or buzzwords, no aggressive sales lines, no exaggerated promises. Address the reader as "you"; the product is "we" only when it acts. Buttons start with a verb ("Find creators", "Send brief"), except the role choice ("I'm a brand", "I'm a creator").

The landing intro's speech bubbles are the one place JORA is not the speaker: they are brands and creators talking, so they use lowercase texting style and Gen Z slang ("say less", "no cap", "lowkey perfect for my page fr"). Still no emoji, and every name and handle in them is made up.

| Where | Line |
| --- | --- |
| Landing headline | Better connections. Better content. |
| Landing supporting text | Discover creators, collaborate on content and grow your brand. JORA makes every collaboration simpler. |
| Creator-facing | Your content deserves opportunities. |
| Brand-facing | Find the right creators for your next campaign. |
| Trust | Clear expectations. Fair collaboration. Transparent payments. |

## Payments are simulated

Payments in this project are simulated with a ledger table. No screen, email or post may say that money is held in escrow, safe, safeguarded, protected, guaranteed or transferred.

- Money waiting in an order reads **"On hold for this order"** ("On hold now" in admin totals).
- Every screen that shows a payment amount to a brand or creator also shows `SIMULATED_PAYMENT_NOTE` from `lib/orderStatus.ts`: "Test mode: payments are simulated and no real money moves."
- Internal status keys such as `paid_in_escrow` stay as they are; only visible copy follows this rule.
- Change this section only when real payment processing exists and has been reviewed.
