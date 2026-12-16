# Landing v2: the landing page in brand v2

Goal of the phase: the landing page takes the approved brand v2 look. It opens on rickshaw (the intro and hero), explains itself in kantha (How it works and "Your money waits for the post"), and closes on rickshaw (the final sign-up section and the footer). The page keeps its structure: the intro animation and the scroll-driven How it works stay, restyled.

**Status: approved by the owner, 2026-12-10. Specs written; no task started.**

Decisions behind this phase (read once; each spec repeats what it needs):

- **Source of the look.** The owner's Claude Design canvas "JORA brand v2 mockups" (slug `7cd6af31-f73c-4d16-8667-ae04309dfb9e`), file `project/Main.dc.html`. Read it with the claude-artifacts tools (`read_file` with `path`); never publish to it. Its intro is a CSS-timed copy of the live `IntroHero`, recoloured. `docs/v2/brand_v2.md` ("The map", "The landing intro") wins where it and the mockup differ. If the canvas can't be read, build from the spec text and list "mockup not compared" under Not verified.
- **Keep the chat randomizer.** `components/landing/introChats.ts` stays as it is: `randomChats` and `fixedChats` pick brands, handles and replies on each load. The mockup shows Fuchka Lab and @tasnimeats only because it froze one example. No task edits `introChats.ts` or hard-codes a brand or handle in the intro.
- **The match.** On both stages the matched pair is the `dhaka` brand bubble and the `replyB` creator bubble (it always answers the Dhaka brand), showing whatever words the randomizer picked.
- **Hero copy (owner, 2026-12-10).** The mockup's copy replaces the old hero: headline "Your brand, live on a creator's page." with "live on a creator's page." in `pink-light`; the mockup's lead; buttons "Post a brief" (marigold) and "Join as a creator" (outline), both to `/signup`; and a scroll cue "Scroll to see how JORA works".
- **Header (owner, 2026-12-10).** Follow the mockup: logo, "How it works" and the account button (Sign in, or Dashboard when signed in) as an outline button. No Creators link and no Get started button, on every page that uses the header. On the landing intro the header is in the `night` tone.
- **No money on the landing page (owner, 2026-12-10).** The "Your money waits for the post" tracker shows no amounts. The mockup's ৳6,000, ৳3,600 and ৳2,400 are left out.
- **Colour.** New rickshaw tokens `night` `#1B1A33`, `pink-light` `#F48FB1` and `marigold` `#F2B705`, used only on rickshaw sections. The map's pink is the `live` value `#C2185B`, written into `public/map/bangladesh.svg` because the SVG is loaded as an image. Pink still means Live in kantha sections.
- **Out of scope:** the sign-in and sign-up screens, the Matched screen (`Matched.dc.html`), removing the Octopia Neue font loader, deleting `CreatorCards.tsx` and `lib/placeholder-creators.ts` (left unused until a cleanup task), dark mode.
- **Order.** Run after design-v2 V.2 (these tasks use V.1's tokens and V.2's Live pill, and edit `app/globals.css` after them). LV.0, then LV.1, then LV.2. LV.3, LV.4 and LV.5 can run in any order after LV.1. One task per session.

---

## LV.0 Docs for landing v2

**Goal:** `brand.md` describes the landing page this phase builds.

**Reads:** this file's decisions; docs/v2/brand_v2.md ("Rickshaw (loud)", "The map", "The landing intro", Typography); docs/v2/brand.md (Colour, Typography, Shape spacing and depth, Voice).

**Build:**
- Colour: rows for `night`, `pink-light` and `marigold` with their roles from brand_v2.md, and a rule that they appear only on rickshaw sections (landing hero, the final sign-up section and the footer).
- Typography: the Display row becomes Plus Jakarta Sans 800, 56px / 1.0 (36px on phones), `letter-spacing: -0.03em`, one accent phrase in `pink-light`. Note that Octopia Neue is no longer used on the page.
- Shape, spacing and depth: replace the "One exception, the landing intro" bullet with brand_v2.md's intro steps and rules (about 12 seconds, header from the first frame, Skip until the hero is up, scroll or swipe skips, once per session, reduced motion shows the final frame, pin pulses and the scroll arrow stop after settling). Add the map and match rules from "The map". Allow a third scroll exception: the landing tracker's dots fill at 60% of the viewport.
- Voice: the landing headline row reads "Your brand, live on a creator's page."

**Files:** docs/v2/brand.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a rule here conflicts with another section of brand.md.

**Acceptance:**
- brand.md lists `night`, `pink-light` and `marigold` with hex, role and the rickshaw-only rule.
- No line in brand.md still says the intro lasts 13 seconds or that the header appears at the end.

**STATUS line:** `LV.0 Docs for landing v2 — rickshaw tokens, Display row, intro and match rules, tracker scroll exception`
**Out of scope:** the full brand_v2 rewrite of brand.md, code.

---

## LV.1 Rickshaw tokens, intro recolour and hero copy

**Goal:** the intro and hero play in rickshaw colours with the new copy and header.

**Reads:** this file's decisions; docs/v2/brand.md Colour and Typography (after LV.0); mockup `project/Main.dc.html` (the `.in-*` styles, `.in-header` and the two `.in-stage` hero blocks); every file under Files.

**Build:**
- globals.css `@theme`: add `night`, `pink-light` and `marigold`. Button.tsx: variants `marigold` (marigold ground, `ink` text) and `night-outline` (transparent, 1px `canvas` border, `canvas` text), both with the existing hover and press motion and a marigold focus ring.
- bangladesh.svg: the path's `fill` becomes `#C2185B`, nothing else.
- IntroHero.css: root ground `night`; disc `live`; brand pins 18px `marigold` with a 3px `night` ring; creator pins 10px `canvas`; brand bubbles white with a navy avatar and navy-on-`primary-soft` "Brand" tag; creator bubbles and typing bubbles `pink-light` with an `ink` avatar and `ink` dots; Skip on `canvas`/12% with `canvas` text.
- IntroHero.tsx: the logo in its dark tone (canvas letters, pink dot); h1, lead, buttons and scroll cue as in the decisions, h1 in `font-display` per the Display row, text in `canvas`.
- Header.tsx: a `tone` prop (`"light"` default, `"night"`). Night: transparent ground, no border, dark logo, `canvas` links. Links: only "How it works"; the account button is an outline (`secondary` on light, `night-outline` on night); Get started and the Creators link go, in the phone menu too. app/page.tsx passes `tone="night"`.

**Files:** app/globals.css, components/ui/Button.tsx, public/map/bangladesh.svg, components/landing/IntroHero.css, components/landing/IntroHero.tsx, components/landing/Header.tsx, app/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a token name clashes with an existing one, or the Button variant type is mapped in another file.

**Acceptance:**
- The intro plays on `night` with a pink map, marigold and canvas pins, white and pink-light bubbles, and a pink record dot and disc.
- The hero shows the new headline, lead and two buttons, both going to `/signup`.
- `/creators` still shows a light header, with no Creators link or Get started.
- Usable at 360px with no horizontal scroll; tap targets at least 44px; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `LV.1 Rickshaw tokens, intro recolour and hero copy — night/pink-light/marigold, marigold and night-outline buttons, pink map, night header`
**Out of scope:** the match ending and timings (LV.2), `introChats.ts`.

---

## LV.2 The intro ends on the match

**Goal:** the intro closes on one brand and one creator joined, then settles into the hero.

**Reads:** this file's decisions (The match, Keep the chat randomizer); docs/v2/brand.md the landing intro rules (after LV.0); mockup `project/Main.dc.html` (`.in-mbrand`, `.in-mc-d`, `.in-mc-p`, `.in-one`, `.in-halo`, `.in-thread`, `.in-match`, the `animation-delay` values and the `joraIntro` script); IntroHero.tsx, IntroHero.css.

**Build:**
- StageSpec gains a `match` entry per stage: the matched creator pin, its glide offset, the two thread paths and the label position, taken from the mockup's two stages. Brand slot `dhaka`, creator slot `replyB`.
- Retime to the mockup: every bubble, pin and typing bubble except the matched pair leaves at 9.6s; the matched creator pin glides into the brand pin at 9.8s; the threads draw at 9.9s (0.7s, `marigold`, 2.5px, round ends, `pathLength="1"`, no dashes); one 26px marigold dot with a `night` ring and a halo pops at 10.5s; the "জোড়া হলো · Matched" label (Hind Siliguri 700 16px, "Matched" 13px `ink-soft`, on a `canvas` pill) rises at 10.55s; the group settles at 10.9s; the hero rises from 11.2s. Drop the pin and typing bubble that enter at 12.4s.
- The threads are drawn under the bubbles, so a two-line reply covers a thread's start instead of crossing it.
- Header shown from the first frame (no delayed animation). Skip intro leaves at 11.8s. Any `wheel` or `touchmove` on the window skips (passive listeners, removed after the skip and on unmount).
- Pin rings pulse 4 times and the scroll-cue arrow bobs 3 times, then rest. Resting styles stay the final frame, so skip, repeat visit and reduced motion all show the match with the threads drawn.

**Files:** components/landing/IntroHero.tsx, components/landing/IntroHero.css, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the match needs a change to `introChats.ts`, or the `replyB` bubble does not answer the Dhaka brand.

**Acceptance:**
- Reload a few times in a new tab: the brands and handles change, and the match always joins the Dhaka brand bubble and the `replyB` reply on screen.
- The header is visible at 0s; Skip stays until the hero is up; a scroll or swipe jumps to the final frame.
- A second load in the same tab, and reduced motion, show the final frame with the match.
- Usable at 360px and 1440px with no horizontal scroll; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `LV.2 The intro ends on the match — dhaka and replyB joined by marigold threads, header from the start, scroll skips`
**Out of scope:** new chat words, changing the randomizer, the Matched screen.

---

## LV.3 How it works in kantha

**Goal:** How it works keeps its scroll behaviour in the v2 colours and one heading size.

**Reads:** this file's decisions; docs/v2/brand.md Colour and Typography (after LV.0); mockup `project/Main.dc.html` (`section#how`, the `.hw-*` styles); every file under Files; grep `app/globals.css` for the Live pulse class from V.2 (read only those lines).

**Build:**
- HowItWorks.tsx: section ground `card` with `line` borders and the still cards on `canvas`; the heading 30px on phones and 40px from 640px, Plus Jakarta Sans 800, `-0.02em`; numbers `primary`. Step 4's line becomes "The creator posts, and JORA pays them in two parts." and keeps its `SIMULATED_PAYMENT_NOTE`. The closing line is `ink`.
- HowStory.tsx: the same heading size; the active step on a `canvas` ground with its number `primary`, other numbers `ink-soft`; the closing line `ink`. The scroll logic stays as it is.
- HowPictures.tsx: the phone picture's dot is `live` with V.2's pulse (still under reduced motion). Nothing else changes.

**Files:** components/landing/HowItWorks.tsx, components/landing/HowStory.tsx, components/landing/HowPictures.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** V.2's pulse is not a class that can be reused here.

**Acceptance:**
- At 1440×900 scrolling still steps through the four pictures; the active number is navy.
- Step 4 reads "The creator posts, and JORA pays them in two parts."
- The phone picture's dot is pink and pulses; under reduced motion it is still.
- At 360px the still cards show with no horizontal scroll; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `LV.3 How it works in kantha — navy numbers, pink record dot, one heading size, two-part step 4`
**Out of scope:** new pictures, changing the scroll behaviour.

---

## LV.4 "Your money waits for the post"

**Goal:** an example tracker explains two-part payment, its dots filling as the reader scrolls, in place of the creator cards.

**Reads:** this file's decisions (No money on the landing page); docs/v2/brand.md Colour, "Payments are simulated" and the tracker scroll exception (after LV.0); mockup `project/Main.dc.html` (the section after `#how`, `.jr-dot` and the `joraDots` script); components/ui/StatusChip.tsx (after V.2); app/page.tsx.

**Build:**
- components/landing/MoneyTracker.tsx (new, client): heading "Your money waits for the post" (LV.3's heading size), the mockup's lead and three check lines (navy ticks), with no amounts.
- Beside it (stacked below 1024px) a white card captioned "Example order" with an ordered list of four steps: Hired ("You pay JORA, and JORA holds it."), Posted with a Live `StatusChip` ("The creator posts it and shares the link."), First part paid ("Post is up, no problem reported"), The rest paid ("When the live period ends"). No amounts.
- Dots: 16px, joined by a 2px `line` hairline, aria-hidden. Empty: white with a 2px `muted` ring. Filled: `thread` for Hired and Posted, `success` for the two payment steps. A dot fills when its top passes 60% of the viewport (passive scroll listener with `requestAnimationFrame`); all are filled under reduced motion or when the section fits the screen. Colour transition 350ms, off under reduced motion.
- app/page.tsx: MoneyTracker replaces CreatorCards. `CreatorCards.tsx` stays in the repo, unused.

**Files:** components/landing/MoneyTracker.tsx, app/page.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a wording rule in "Payments are simulated" forbids a line here.

**Acceptance:**
- Scrolling down fills the dots one by one; scrolling up empties them; reduced motion shows all filled.
- Posted shows a pink Live pill. No ৳ amount appears in the section.
- The creator cards no longer show on `/`.
- At 360px the card sits under the text with no horizontal scroll; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `LV.4 Your money waits for the post — example tracker with scroll-filled dots, no amounts, replaces creator cards`
**Out of scope:** real order data, deleting CreatorCards.

---

## LV.5 Dark ending: sign-up section and footer

**Goal:** the page closes on `night` with one marigold call to action.

**Reads:** this file's decisions; docs/v2/brand.md Colour (after LV.0); mockup `project/Main.dc.html` (`section#start` and the footer); components/landing/CtaBand.tsx, components/landing/Footer.tsx; components/ui/Button.tsx (the variants from LV.1, read only those lines).

**Build:**
- CtaBand.tsx: `night` ground, `id="start"`. Heading "Be one of the first on JORA" with "JORA" in `pink-light` (LV.3's heading size), lead "JORA is new. Start now and help shape how it works." Two cards (`canvas` at 6% ground, `canvas` at 22% border): "For brands" with the mockup's line and a `marigold` "Post your first brief" button; "For creators" with the mockup's line and a `night-outline` "Join as a creator" button. Both go to `/signup`.
- Footer.tsx: `night` ground with a `canvas`/16% top border, the dark logo, "Made in Bangladesh.", `SIMULATED_PAYMENT_NOTE` and the copyright line, all `canvas`.

**Files:** components/landing/CtaBand.tsx, components/landing/Footer.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** the footer is used on another page that must stay light.

**Acceptance:**
- The last section and the footer are on `night`, with one marigold button and one outline button, both to `/signup`.
- The footer shows the simulated-payment note.
- At 360px the cards stack with no horizontal scroll; buttons are at least 48px; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `LV.5 Dark ending — night sign-up section with marigold and outline buttons, night footer`
**Out of scope:** a waitlist form, new routes.

## LV.6 Footer with links and the river scene

**Goal:** the footer has link columns and a one-colour drawing of an evening on the Buriganga under them (owner, 2026-12-15).

**Reads:** docs/v2/brand.md Colour and Motion; components/landing/Footer.tsx. The design is the owner's canvas "JORA footer with riverside scene".

**Build:**
- Footer.tsx: logo (links to `/`), a two-line description, columns Product (How it works, Post a brief, Join as a creator), Company (Sign in) and Legal, `SIMULATED_PAYMENT_NOTE` and the copyright line over a `canvas`/16% border. Links `canvas`/72%, `pink-light` on hover, `marigold` focus ring.
- Links with `href: null` (About, Contact, Terms, Privacy, Refund policy, social icons) stay hidden until the page or account exists; a column with no live links is hidden.
- `public/footer/buriganga-night.svg`: cream ink on `night`, the `live` pink only on the creator's phone. Shown with `<img loading="lazy">`, decoration only (`alt=""`); phones crop to the creator and rickshaw at 260px tall. No animation.

**Files:** components/landing/Footer.tsx, public/footer/buriganga-night.svg, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none

**Acceptance:**
- No footer link goes to a page that doesn't exist.
- At 360px no horizontal scroll, links at least 44px tall, the scene shows the creator and the rickshaw; at 1280px the whole scene shows.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `LV.6 Footer with links and the river scene — link columns, hidden links for unbuilt pages, lazy one-colour Buriganga SVG`
**Out of scope:** About, Contact and legal pages; social accounts; the `waiting` branch.

---

## LV.7 How it works as a circle selector

**Dropped (owner, 2026-12-16).** Built once and then removed: the pinned ring suits a video more than a page section. Do not build it. How it works stays as in LV.3.

**Goal:** from 1024px, How it works pins and shows one step at a time inside a large ring that draws round as the reader scrolls (owner, 2026-12-15).

**Reads:** docs/v2/brand.md Colour and "Where motion happens" (the second exception); every file under Files.

**Build:**
- HowStory.tsx, desktop frame only: keep the sticky frame, section height and scroll progress as they are. Replace the two-column layout with the heading top-left and, centred, a thin `line` ring (about 460px, smaller on short screens) holding a `canvas` inner circle (about 240px) with the active step's picture, scaled to fit inside it, not cropped.
- On the ring: the active step's title at the top with a small navy dot; "0N / 04" on the right; the step's line under the inner circle; a "Scroll" cue at the bottom until step 2. A navy arc draws round the ring with scroll progress (scroll sets it directly, no timer). Four tick buttons on the ring at the step starts, at least 44px tap area, `aria-current` on the active one; a click uses the existing smooth scroll to that step.
- Pictures cross-fade in the inner circle (0.3s opacity, nothing else). Under `prefers-reduced-motion` they swap with no fade and the arc jumps step by step.
- Screen readers: the ring, arc and counter are `aria-hidden`; the active title is real text; the four steps stay in an ordered list. The closing line stays under the ring.
- HowPictures.tsx: only what is needed to draw a picture at the inner circle's size (for example a `size` prop).
- brand.md: rewrite the second exception to describe the ring. This replaces the per-step circles on desktop from LV.3 and L.3; phones and short screens keep the still cards with their own circles.
- The section stays kantha; the reference's dark look is not copied.

**Files:** components/landing/HowStory.tsx, components/landing/HowPictures.tsx, docs/v2/brand.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none · **Manual steps:** none
**Stop and ask if:** a picture can't be read at the inner circle's size; the change needs HowItWorks.tsx or the cards.

**Acceptance:**
- At 1440×900 the section pins; scrolling moves the arc round, the counter goes 01 to 04 and the picture changes inside the circle; the page unpins after step 4.
- Scrolling back reverses it. The scroll speed is never changed and nothing snaps.
- Clicking a tick scrolls to that step. Tab reaches the ticks with a visible focus ring.
- With reduced motion on, nothing fades; the arc jumps per step.
- At 360px and on a 1280×600 screen the still cards show as before, with no horizontal scroll.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `LV.7 How it works as a circle selector — pinned ring with a scroll-drawn arc, step counter, picture in the centre circle, tick buttons`
**Out of scope:** the phone cards, new pictures, a dark section, buttons inside the ring, scroll snapping.
