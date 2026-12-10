# JORA brand guidelines, v2: the record dot

**Status: approved design, being built.** The design tasks in `tasks/design-v2.md` build this file. Until they are done, `brand.md` and `app/globals.css` still hold the live system. This file replaces only the sections it names. Every other section of `brand.md` carries over unchanged: Status tones, Shape and spacing, Voice and Payments are simulated. When the design tasks are done, this file replaces `brand.md`.

The approved mockups are on the Claude Design canvas "JORA brand v2 mockups" (artifact `7cd6af31-f73c-4d16-8667-ae04309dfb9e`). Where this file and a mockup disagree, this file wins.

## The idea

JORA is জোড়া, "a pair": a brand and a creator joined so that a post goes live. The brand's one signature is the **record dot** from the logo: the "o" in the wordmark is a phone, and its dot is a camera's recording light. The dot means one thing everywhere: *this is live*.

The brand has two styles, taken from two Bangladeshi crafts:

- **Rickshaw (loud):** an indigo-night ground, hot pink and marigold, like the painted back of a Dhaka rickshaw. Used where JORA introduces itself.
- **Kantha (quiet):** navy and ink on a light ground, calm and plain. Used where people work, decide and pay. Kantha gives this style its calm colours only: there is no stitching anywhere in the brand.

Both styles share the same ink, ground, type and logo, so they read as one brand.

## Personality (replaces two rows in `brand.md`)

| JORA is | JORA is not |
| --- | --- |
| Locally rooted: rickshaw colours, Bangla where it matters, Bangladeshi brands and creators in every example | Folk decoration for its own sake: no paisley, no rickshaw clip art, no alpana borders, no stitched or textile effects |
| Loud in one place per page, on public pages only | Noisy or colourful while someone is filling a form, approving work or paying |

The other rows stay as `brand.md` has them.

## Which style, where

| Style | Screens | Why |
| --- | --- | --- |
| Rickshaw | Landing hero, the landing page's final sign-up section and footer, sign-up and sign-in, the matched screen, social posts | First impressions and celebrations, where people should feel something |
| Kantha | Every app screen: home pages, briefs, campaigns, orders, the order tracker, chat, earnings, payouts, profile, settings, admin | Work and money, where people need calm and trust |

A screen uses one style. The landing page is the one exception: it opens on rickshaw (the hero), explains itself in kantha (How it works and "Your money waits for the post"), and closes on rickshaw (the final sign-up section and the footer).

## Colour (replaces Colour in `brand.md`)

All text pairs meet 4.5:1, and every ratio below was computed from the hex values. Contrast is against `canvas` unless stated.

### Shared

| Token | Hex | Role | Contrast |
| --- | --- | --- | --- |
| `canvas` | `#FAF8F5` | Page ground | — |
| `card` | `#FFFFFF` | Cards, fields, sidebar | — |
| `ink` | `#1B1A33` | Primary text everywhere | 15.9:1 (16.9:1 on white) |
| `ink-soft` | `#5B5870` | Secondary text, labels, help text, secondary button borders | 6.4:1 (6.8:1 on white) |
| `muted` | `#7A778C` | Form field borders, the ring of a step still to come, placeholders 18px and up | 4.1:1 on white |
| `line` | `#E7E2DC` | Card borders and dividers only, never the edge of a control | — |
| `record` | `#C2185B` | The record dot: the logo's dot, the Live dot, the Live pill text | 5.5:1; white on it 5.9:1 |
| `record-soft` | `#F8E1EA` | The Live pill's ground | `record` on it 4.7:1 |

### Kantha (quiet)

| Token | Hex | Role | Contrast |
| --- | --- | --- | --- |
| `navy` | `#24366B` | The one main button per view, active nav, links, focus rings, notification badges | 10.9:1; white on it 11.6:1 |
| `navy-soft` | `#E6EAF4` | Active sidebar item, selected choice cards, brand avatars | `navy` on it 9.6:1 |
| `done-step` | `#B3261E` | The dot of an order step that has happened (Hired, Draft approved, Posted) | 6.5:1 on white |

Payment steps that are done use the `done` green from `brand.md` (`#2F6B47`), so money keeps its status colour.

### Rickshaw (loud)

| Token | Hex | Role | Contrast |
| --- | --- | --- | --- |
| `night` | `#1B1A33` | Full-bleed ground for rickshaw sections (the same value as `ink`) | `canvas` text on it 15.9:1 |
| `pink` | `#C2185B` | The map's fill (decoration only: 2.9:1 on `night`) | — |
| `pink-light` | `#F48FB1` | Accent words in headings on `night`, creator chat bubbles | 7.6:1 on `night`; `ink` on it 7.6:1 |
| `marigold` | `#F2B705` | The main button on `night`, brand pins and the match threads on the map | `ink` on it 9.3:1; never as text on light grounds |

### Colour rules

- **One colour, one meaning.**
  - `record` pink means *live* and nothing else: the logo's dot, the Live dot and the Live pill. It never colours a badge, an error or a button.
  - `navy` is for actions and the user's place: the one main button, the active nav item, focus rings and notification badges.
  - The `done-step` red marks a step that has happened. Errors and destructive actions keep the `danger` tone from `brand.md`, always as a labelled pill or a labelled button.
  - Nothing is shown by colour alone: every status has a text label.
- **One main button per view.** It is `navy` with white text on kantha screens, and `marigold` with `ink` text on `night`. Give it to the most urgent action (Review draft, Add post link, Pay now when it has the least time left), not to the least urgent one. Secondary buttons are white with a 1px `ink-soft` border, or a `canvas` outline on `night`.
- **Form controls are visible.** Field and choice borders are `muted` (4.1:1), never `line`.
- **No gradients or glassmorphism.** This rule from `brand.md` still holds.
- **No dark mode for now.** The site is light only. Rickshaw sections are dark by design, not by appearance setting.

## The record dot

The dot is the brand's one signature. It appears:

1. **In the logo:** the dot in the wordmark's "o". `record` pink on light grounds and on `night`.
2. **As Live:** an 8px `record` dot inside the Live pill (`record` text on `record-soft`). It pulses slowly (2s, like a recording light), the only repeating motion in the app.
3. **In the landing intro:** the logo's dot blinks, the camera pushes into it, and it opens into the map (see The landing intro).
4. **As the match:** on the map, a brand's dot and a creator's dot merge into one, marked "জোড়া হলো · Matched".

It never decorates: no dot bullets, no dot patterns, no dots on buttons.

## Trackers and steps

Order and payment trackers are a column of 16px dots joined by a 2px `line` hairline. No dashes or stitches.

- A step that has happened is a solid dot: `done-step` red for order steps, `done` green for payment steps.
- A step still to come is a white dot with a 2px `muted` ring.
- Every step has a text label and a date or amount ("Hired · 2 Dec", "First part paid ৳3,600", "The rest · in 9 days"), plus hidden "Done" or "Coming up" text for screen readers.
- Payment names are always "First part" and "The rest", on every screen.
- On the landing page only, step dots fill as the reader scrolls past them (at 60% of the viewport). In the app they are drawn filled.

## The map

The map of Bangladesh (`public/map/bangladesh.svg`) is decoration for screen readers (`aria-hidden`). Its bubbles are real text.

- **Rickshaw:** the map filled `pink`, with no border, on `night`. Brand pins are 18px `marigold` dots with a 3px `night` ring. Creator pins are 10px `canvas` dots.
- **Bubbles:** brand bubbles are white cards with a navy avatar and a navy "Brand" tag. Creator bubbles are `pink-light` with an `ink` avatar and a "Creator" tag. Each bubble has its own ground, so its text never sits on the map.
- **The match:** two solid `marigold` threads (2.5px, round ends, no dashes) draw from the brand's bubble and the creator's bubble and meet at the "জোড়া হলো · Matched" label. They are the only threads in the brand.

## The landing intro

The landing hero plays the intro from `components/landing/IntroHero.tsx` in rickshaw colours, about 11 seconds:

1. The logo's record dot blinks twice.
2. The camera pushes into the logo's phone.
3. The dot opens into the pink map.
4. Brands post gigs, and creators type and reply.
5. Everything except one brand and one creator fades.
6. The creator's dot glides into the brand's dot and they merge, the two threads draw in, and "জোড়া হলো · Matched" appears.
7. The map settles to the right and the headline, lead and buttons rise in.

Rules:

- The header is visible from the first frame.
- Skip intro stays until the hero is up, and any scroll or swipe skips to the final frame.
- It plays once per browser session.
- Under `prefers-reduced-motion`, the final frame shows straight away.
- After it settles, nothing keeps moving except the Live pill: pin pulses stop and the scroll arrow rests.

## Typography (replaces Typography in `brand.md`)

Three families, all already loaded, with no new font dependency: Plus Jakarta Sans, Inter and Hind Siliguri. Octopia Neue is retired.

| Style | Family | Size / line height | Weight | Use |
| --- | --- | --- | --- | --- |
| Display | Plus Jakarta Sans | 56px / 1.0 (36px on phones) | 800 | Rickshaw heroes only; one accent phrase in `pink-light` |
| Section heading | Plus Jakarta Sans | 40px / 1.1 (30px on phones) | 800 | Landing section headings and app page titles |
| H3 to Caption, Button | As in `brand.md` | As in `brand.md` | As in `brand.md` | Unchanged |
| Bangla | Hind Siliguri | At least 16px, line height at least 1.6 | 700 for labels | The match label and Bangla copy |

Display and section headings use `letter-spacing: -0.03em` and `-0.02em` respectively, and `text-wrap: balance`.

**Money and dates:** money is as in `brand.md`. Dates are written "11 Dec 2026" everywhere, never `11/12/2026` or `mm/dd/yyyy`.

## App layout

- **Desktop:** a white sidebar with the logo, "Brand account" or "Creator account", the navigation and the account name with Sign out. A notification bell sits top right with a `navy` badge.
- **Phones (below 768px):** the sidebar becomes a bottom tab bar of at most five destinations, and no destination is ever hidden.
  - **Brand:** Home, Briefs, Campaigns, Creators, Profile.
  - **Creator:** Home, Orders, Campaigns, Samples, Profile. Earnings is reached from the Home earnings card and the desktop sidebar.
- **Home pages** lead with what needs the user: "N orders need you", most urgent first, each with its one action. A side column shows money ("Your money" for brands, "Your earnings" for creators) and what is waiting on the other side.
- **Lists:** every order, brief and waiting item is a link with a chevron and a hover state. Only an item that needs action gets a button.
- **Statuses** are in sentence case, one name per state, as in `STATUS_TONES`.
- **Focus:** every control shows a 2px `navy` focus ring, including custom radio cards (`label:has(input:focus-visible)`).
- **Controls:** every control is at least 44px tall, and main buttons 48px.

## Logo (changes to Logo in `brand.md`)

The English wordmark `Jora` stays as it is, drawn as SVG and used through `components/ui/Logo.tsx`. It appears once per screen: in the header or sidebar. App page headers show the page title, not the logo again.

- **The record dot** in the "o" is `record` pink on every ground. This replaces "keep the record dot terracotta". It needs new versions of the files in `public/logo/`.
- **The icon** (`jora-icon.svg`): the phone outline in `canvas` with the `record` dot, on a `night` square.

জোড়া is never the logo. It appears as a word, mainly on the match label "জোড়া হলো" (16px, Hind Siliguri 700, with "Matched" beside it).

## Voice addition

The match is the one moment the brand speaks Bangla: "জোড়া হলো" with "Matched" next to it for people who don't read Bangla. The speech-bubble rules from `brand.md` (lowercase texting style, Gen Z slang, no emoji, made-up names) apply to map bubbles too.

Payment copy never says a payment waits for the brand to confirm. The first part is released after the report window, and the rest when the live period ends.

## What changes in code

Each item has its own task in `tasks/design-v2.md`.

1. New tokens in `app/globals.css`, replacing the forest, terracotta and cream tokens.
2. The app shell: sidebar and phone tab bar.
3. The app pages, restyled one task at a time.
4. The order and payment trackers with dots and hairlines.
5. The landing intro and page in the rickshaw and kantha styles.
6. New logo colour versions in `public/logo/`.
7. `brand.md` replaced by this file, once the tasks are done.
