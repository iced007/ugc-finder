# Motion specs 01: buttons and interface motion

Run M.0 first, then M.1. M.2 to M.5 get their specs after M.1 lands, each from a mockup the owner approves.

## Decisions

Owner decisions 2026-12-07, from an approved mockup of the buttons.

- **Feel:** subtle and quick. Hover and press run in 200ms, and the arrow swap in 380ms. Easing is `cubic-bezier(.25,1,.5,1)`: fast at the start with a soft settle. Only `transform`, `opacity`, colours and `box-shadow` animate, never width, height or position, so motion stays smooth on slow phones.
- **Buttons are playful.** On hover a button lifts 1px with a soft shadow, and on press it settles back and shrinks to 98% (80ms). A primary call to action can carry an arrow: on hover the arrow on the right slips away (130ms), the label glides 24px right (380ms, starting 70ms in) and a new arrow arrives on the left (380ms, starting 110ms in). Leaving reverses it. These timings keep at least the resting 8px gap between label and arrow on every frame; do not shorten the delays.
- **Focus ring:** the existing 2px `accent-ink` ring now grows from 0 to a 3px offset in 120ms. It shows for keyboard focus only (`:focus-visible`).
- **Loading:** a `loading` button keeps its width, swaps its label for an 18px spinning ring in the text colour, sets `aria-busy` and `disabled`, and can't be pressed again.
- **Variants:** `primary`, `secondary` and `ghost` stay; `danger` is new: `danger` fill with white text (7:1), hover 90% mix with white, for cancel, delete, decline and dispute.
- **Hover only where there is hover:** lift and arrow swap sit inside `@media (hover: hover)`, so a tap on a phone never leaves a button stuck in its hover state. Press feedback works everywhere.
- **Reduced motion:** the existing global rule in `app/globals.css` stays and wins: nothing moves, the arrow stays on the right, and the spinner shows as a still ring next to `aria-busy`.
- **Never on scroll.** The two landing exceptions (`IntroHero`, `HowStory`) are unchanged.
- **Planned, specs to come after M.1:** M.2 linked cards rise 2px on hover with `--shadow-card`; M.3 notification panel, phone "More" menu and dialogs fade and slide in; M.4 dashboard lists fade in once when their data first arrives; M.5 a tick or short highlight after save, send or approve; M.6 onward, switching forms to `loading` and `danger`, one area per task.

## M.0 Motion rules in the brand guide

**Goal:** `brand.md` describes the new motion and button rules, so M.1 to M.6 build against the docs.

**Reads:** this file's decisions, docs/v2/brand.md sections Colour (the button bullets), Layout and Motion

**Build:**
- `docs/v2/brand.md`: replace the "**Motion:**" bullet with the decisions above in four short bullets (feel and easing; buttons including the arrow swap; hover-only media query and never on scroll; reduced motion). Keep both landing exceptions word for word, and change their closing "Nothing else on the site animates in" to "Nothing else animates in on scroll".
- Same file, after the "One primary (forest) button per view area" bullet: one bullet naming the four variants with their use, one for `loading`, and one saying the arrow is for a primary call to action that takes the user somewhere new (landing, header), never for a form submit.
- This replaces the brand.md Motion rule set in J.0.

**Files:** docs/v2/brand.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** another doc in `docs/v2/` (grep `motion`, `animat`) states a rule that conflicts with the decisions above.

**Acceptance:**
- brand.md's Motion bullets match the decisions; the two landing exceptions are unchanged apart from the one closing sentence.
- The button bullets name primary, secondary, ghost and danger, `loading` and the arrow rule.

**STATUS line:** `M.0 Motion rules in the brand guide — playful buttons, 200ms soft easing, hover-only media query, reduced motion, button variants`
**Out of scope:** any code, cards, menus, lists or success feedback.

## M.1 Button motion, focus ring, loading and danger

**Goal:** every `Button` lifts and presses, primary calls to action can swap their arrow, keyboard focus grows a ring, and buttons support `loading` and `danger`.

**Reads:** this file's decisions, docs/v2/brand.md Motion and button bullets (after M.0), components/ui/Button.tsx, app/globals.css (`@theme`, the `:focus-visible` rule and the reduced-motion block), the `FindCreators` function in components/landing/IntroHero.tsx, components/landing/Header.tsx lines 50 to 90

**Build:**
- `app/globals.css`: tokens `--ease-soft: cubic-bezier(.25,1,.5,1)`, `--ease-quick: cubic-bezier(.33,1,.68,1)`, `--duration-quick: 130ms`, `--duration-base: 200ms`, `--duration-glide: 380ms`, `--shadow-lift: 0 6px 16px -8px rgb(37 41 37 / .35)`; the `:focus-visible` rule animates `outline-offset` from 0 to 3px and `outline-color` from transparent in 120ms. Keep the reduced-motion block as it is.
- `components/ui/Button.tsx`: `variant` gains `danger`; new props `loading?: boolean` and `arrow?: boolean` (primary only; ignored with `loading`). Base adds `transition` on transform, box-shadow and colours with `--duration-base` and `--ease-soft`; `active:scale-[0.98] active:translate-y-0`; inside `@media (hover: hover)` (Tailwind `hover:` already is in v4): `-translate-y-px` and `--shadow-lift`, none for ghost or disabled. `loading`: label `invisible` (keeps width), an absolutely centred 18px ring with `animate-spin` and `aria-hidden`, `aria-busy="true"`, `disabled`. `arrow`: the label sits in an inline wrapper with the two arrows positioned inside that wrapper, not at the button edges, so full-width buttons work; the timings in the decisions, as transitions on hover and `focus-visible`, with the delays set on the state they lead to.
- `IntroHero.tsx` `FindCreators` and `Header.tsx` desktop "Get started" (line 57): add `arrow`. Nothing else in those files changes.

**Files:** components/ui/Button.tsx, app/globals.css, components/landing/IntroHero.tsx, components/landing/Header.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none (CSS and Tailwind only)
**Manual steps:** none
**Stop and ask if:** a `Button` caller passes `className` that fights the new transform or transition; `Header.tsx` or `IntroHero.tsx` would need more than the `arrow` prop; the arrow wrapper breaks the hero's phone button (`w-full`).

**Acceptance:**
- Hovering any primary or secondary button lifts it 1px with a shadow; pressing shrinks it slightly; ghost and disabled never lift.
- Hovering "Find creators" on the landing page (desktop and the phone layout) moves the arrow from the right of the label to the left with no overlap at any moment and no change in width; leaving reverses it. The same on the header's "Get started".
- Tabbing onto a button grows the terracotta ring; clicking with a mouse shows no ring.
- A temporary `loading` on a form button shows the spinner, keeps the width and can't be clicked twice; remove it before finishing. `danger` renders red with white text.
- With reduced motion on (DevTools rendering emulation), nothing moves and the arrow stays on the right.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.1 Button motion, focus ring, loading and danger — lift and press, arrow swap on hero and header, growing focus ring, loading and danger variants`
**Out of scope:** using `loading` or `danger` in forms (M.6 onward), cards, menus, lists, success feedback.

## M.2 Linked cards rise on hover

**Goal:** a card that is a link rises 2px and its shadow deepens on hover, so it reads as something to press; cards that are not links never move.

Owner approved the mockup on 2026-12-08: rise 2px, deeper shadow and a slightly darker border over 200ms with `--ease-soft`; press settles it back in 80ms; the keyboard focus ring is the same as on buttons. The mockup also zoomed a full-bleed card photo 3%. No linked card has a full-bleed photo today (the directory card has a small `Avatar`), so the zoom waits for a card that does.

**Reads:** this file's decisions, docs/v2/brand.md Motion bullets and the Shadow rule, components/ui/Card.tsx, app/globals.css (`@theme static` shadow and motion tokens), app/creators/page.tsx lines 112 to 150 (the only `Card` with `href`)

**Build:**
- `app/globals.css`: after `--shadow-lift`, add `--shadow-raise: 0 1px 2px rgb(37 41 37 / 0.05), 0 14px 28px -14px rgb(37 41 37 / 0.28);` (two layers, like `--shadow-card`, so the change animates smoothly).
- `components/ui/Card.tsx`: with `href` only, replace `transition-colors hover:border-ink` with `transition-[translate,box-shadow,border-color] duration-(--duration-base) ease-soft hover:border-ink/25 hover:shadow-(--shadow-raise) motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 active:duration-[80ms]`. Update the `href` doc comment. Cards without `href` do not change. The global `:focus-visible` rule already gives the ring; add nothing for focus.
- `docs/v2/brand.md` Shadow rule: "three" shadows, adding `--shadow-raise` for linked cards on hover.

**Files:** components/ui/Card.tsx, app/globals.css, docs/v2/brand.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a `Card` with `href` passes a `className` that sets its own transform, shadow or transition; the rise clips against a parent with `overflow-hidden` on the directory page.

**Acceptance:**
- On `/creators` at desktop width, hovering a creator card lifts it 2px with a deeper shadow and darker border, and leaving settles it back, all in about 200ms; pressing drops it back before the page changes.
- Tabbing onto a creator card grows the terracotta ring; the cards on `/creators/[profileId]` and the dashboard (no `href`) never move or change shadow on hover.
- At 360px no card moves (no hover) and there is no horizontal scroll.
- With reduced motion on (DevTools rendering emulation), the card does not move; the shadow and border may still change.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.2 Linked cards rise on hover — creator directory cards lift 2px with a deeper shadow; plain cards stay still`
**Out of scope:** photo zoom, cards that are not links, menus, lists, success feedback.

## M.3 Panels, the More menu and dialogs fade in

**Goal:** the notification panel, the phone "More" menu and the two dialogs fade and slide a few pixels in when they open, so they read as coming from the control that opened them.

Owner approved the mockup on 2026-12-08:
- Opening: fade in over 200ms with `--ease-soft`. The notification panel drops 6px and grows from 98% from its top-right corner; the "More" menu rises 8px and grows from 98% from its bottom-right corner; a dialog rises 8px and grows from 96% while its backdrop fades to `black/50`.
- Closing: a quicker 130ms fade with `--ease-quick` where the element stays in the page. The two dialogs stay in the page, so they fade out. The bell panel and "More" menu are removed from the page when they close, so they close instantly; keeping them in the page only for the fade is not worth the change.
- Reduced motion: the global rule in `app/globals.css` cuts every transition to 0.01ms, so they simply appear.

**Reads:** this file's decisions, components/dashboard/NotificationBell.tsx lines 110 to 125, components/dashboard/DashboardNav.tsx lines 165 to 185, components/orders/DeliveryPanel.tsx lines 430 to 450, components/account/DeleteProfile.tsx lines 65 to 80, app/globals.css (`@theme static` motion tokens and the reduced-motion block)

**Build:**
- `app/globals.css`: three utilities, after the `@layer base` block:
  - `@utility pop-down`: `transform-origin: top right; transition: opacity, translate, scale` over `--duration-base` with `--ease-soft`; inside `@starting-style`: `opacity: 0; translate: 0 -6px; scale: 0.98`.
  - `@utility pop-up`: the same with `transform-origin: bottom right` and a starting `translate: 0 8px`.
  - `@utility dialog-motion`: closed state `opacity: 0; translate: 0 6px; scale: 0.98`, transitions on `opacity, translate, scale, display, overlay` over `--duration-quick` with `--ease-quick` and `transition-behavior: allow-discrete`; `&[open]` `opacity: 1; translate: 0 0; scale: 1` over `--duration-base` with `--ease-soft`, starting in `@starting-style` at `opacity: 0; translate: 0 8px; scale: 0.96`; `&::backdrop` fades its background from transparent to `rgb(0 0 0 / 0.5)` the same way (open slow, close quick).
- `NotificationBell.tsx`: add `pop-down` to the panel's `className`. `DashboardNav.tsx`: add `pop-up` to the "More" panel's `className`. Nothing else in either file.
- `DeliveryPanel.tsx` and `DeleteProfile.tsx`: add `dialog-motion` to each `<dialog>` and replace `backdrop:bg-black/50` with nothing (the utility owns the backdrop). Nothing else in either file.

**Files:** app/globals.css, components/dashboard/NotificationBell.tsx, components/dashboard/DashboardNav.tsx, components/orders/DeliveryPanel.tsx, components/account/DeleteProfile.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none (CSS only)
**Manual steps:** none
**Stop and ask if:** Tailwind rejects `@starting-style` or `&::backdrop` inside `@utility`; a panel's existing classes already set `transition`, `transform-origin` or `opacity`; a dialog closes before its fade can play in a way that leaves it blocking the page.

**Acceptance:**
- Opening the bell panel on a dashboard (desktop and 360px) fades it in and drops it slightly from the bell; closing it is instant.
- On a phone-width dashboard, "More" rises from the bar as it fades in; closing is instant.
- The delete-profile dialog on the account page fades in with its backdrop and rises slightly; Cancel and Escape fade it out quickly; afterwards the page is usable (nothing invisible left blocking clicks).
- The dispute reminder dialog in `DeliveryPanel` fades in the same way.
- With reduced motion on (DevTools rendering emulation), all four appear and disappear without moving.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.3 Panels, the More menu and dialogs fade in — bell panel drops in, More rises from the bar, dialogs rise with a fading backdrop and fade out`
**Out of scope:** close fades for the bell panel and "More" menu, other overlays, lists, success feedback.

## M.4 Dashboard lists fade in

**Goal:** when a dashboard list's data first arrives, its items fade in and rise 4px one after another, so the page settles instead of snapping in.

Owner approved the mockup on 2026-12-08:
- Each item fades in and rises 4px over 240ms with `--ease-soft`, 40ms after the one before. From the sixth item on, all share the sixth's delay (200ms), so any list settles in about 440ms.
- It plays once, when an item first appears. Live updates do not replay it; an item that arrives later fades in on its own. That comes free from a CSS animation, because React keeps existing rows mounted.
- The loading text stays as it is. Reduced motion: the global rule cuts the animation to an instant change.

**Reads:** this file's decisions, app/globals.css (motion tokens, the M.3 utilities and the reduced-motion block), components/dashboard/NeedsYouList.tsx lines 25 to 40, components/dashboard/WaitingList.tsx lines 20 to 30, components/creator/IncomingOrderList.tsx lines 170 to 184

**Build:**
- `app/globals.css`: `@keyframes rise-in { from { opacity: 0; translate: 0 4px; } }` and `@utility rise-list` after the M.3 utilities: `& > *` runs `rise-in` over 240ms with `--ease-soft` and `both` fill; `& > :nth-child(2)` to `:nth-child(5)` get delays of 40, 80, 120 and 160ms; `& > :nth-child(n + 6)` gets 200ms.
- Add `rise-list` to the `<ul>` of `NeedsYouList`, `WaitingList` and `IncomingOrderList`. Nothing else in those files changes. These cover the creator and brand home pages and the creator orders page.

**Files:** app/globals.css, components/dashboard/NeedsYouList.tsx, components/dashboard/WaitingList.tsx, components/creator/IncomingOrderList.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none (CSS only)
**Manual steps:** none
**Stop and ask if:** Tailwind rejects the child selectors inside `@utility`; a list's items already set `animation`, `opacity` or `translate`; a list re-mounts its items on every live update (the fade would replay).

**Acceptance:**
- Signed in as a creator, the home page's "Needs you" and "Waiting" lists and the orders page fade in one item after another when they load, all settled in under half a second.
- Signed in as a brand, the home page lists do the same.
- A live change (for example an order moving stage in another tab) does not replay the fade on items already showing.
- At 360px no horizontal scroll; with reduced motion on (DevTools rendering emulation), the items just appear.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.4 Dashboard lists fade in — home "Needs you" and "Waiting" lists and creator orders rise in once, 40ms apart`
**Out of scope:** other lists (campaigns, applicants, samples, admin), stat cards, skeleton loading, success feedback.

## M.5 Success feedback

**Goal:** saving a profile, sending an offer and an applicant moving to "Offer sent" confirm with a short green signal instead of a plain line of text.

Owner approved the mockup on 2026-12-08 and chose all three:
- **A, tick message:** the success message fades in and rises 2px over 200ms. In front of it a 20px `success-soft` circle grows in from 60% over 260ms, and a `success` tick draws itself (stroke offset) over 280ms, starting 120ms in. Text is `success`, 14px, medium.
- **B, button confirms:** after a save, a `success` layer with a white tick and "Saved" covers the button for 1.5 seconds, then fades away. It fades in over 120ms and out over the last 225ms. It is a CSS animation that plays when the layer appears, so no timer code is needed, and the button keeps its width.
- **C, row glow:** a row that just changed holds a `success-soft` background and a slightly greener border for the first 300ms, then fades back over the rest of 1.2 seconds. It plays only for a change made while the page is open, never on page load.
- Forms use B and A together, a send that clears its form uses A, and lists use C.
- Reduced motion: the global rule ends each animation at once, so the button layer never shows, the tick shows already drawn, and the row does not glow. The message is still there for screen readers (`role="status"`).

**Reads:** this file's decisions, components/ui/Button.tsx, app/globals.css (motion tokens, M.3 and M.4 utilities, reduced-motion block), components/creator/CreatorProfileForm.tsx lines 640 to 662, components/brand/BrandProfileForm.tsx lines 440 to 456, components/brand/CampaignApplicants.tsx lines 348 to 382 and 520 to 532

**Build:**
- `app/globals.css`: keyframes `tick-pop` (from `scale: 0.6; opacity: 0`), `tick-draw` (to `stroke-dashoffset: 0`), `saved-flash` (0% `opacity: 0`, 8% and 85% `opacity: 1`, 100% `opacity: 0`) and `success-glow` (0% to 25% `background-color: var(--color-success-soft)` and border `color-mix(in srgb, var(--color-success) 30%, var(--color-line))`, 100% back to `var(--color-card)` and `var(--color-line)`). Add `@utility flash-success { animation: success-glow 1200ms ease-out; }`.
- New `components/ui/SuccessMessage.tsx`: `SuccessMessage({ children, className })` renders `<p role="status">` with `inline-flex items-center gap-2 text-success text-sm font-medium`, fading in with `msg-in` (from `opacity: 0; translate: 0 2px`; add these keyframes too) over `--duration-base` and `--ease-soft`. In front of the text, an `aria-hidden` 20px SVG holds a circle (`fill` success-soft, `tick-pop`) and a tick path `M5.5 10.5l3 3 6-6.5` (stroke success, width 2.2, round caps, `stroke-dasharray: 14`, starting offset 14, `tick-draw` 280ms with 120ms delay and `forwards` fill).
- `components/ui/Button.tsx`: new prop `saved?: boolean` on native buttons only. When true, render inside the button an `aria-hidden` layer `absolute inset-0 flex items-center justify-center gap-1.5 rounded-[inherit] bg-success text-white pointer-events-none` with the same tick (white stroke, no circle) and the text "Saved", animated `saved-flash 1500ms ease-out both`. Nothing else in Button changes.
- `CreatorProfileForm.tsx` and `BrandProfileForm.tsx`: pass `saved={saved}` to the Save button, and replace the "Profile saved successfully." `<p>` with `<SuccessMessage>Profile saved</SuccessMessage>`. Nothing else changes.
- `CampaignApplicants.tsx`: replace the "Offer sent. …" `<p>` with `<SuccessMessage>` keeping the same text. In `ApplicantCard`, keep the status from the first render (`const [firstStatus] = useState(applicant.status)`), and add `flash-success` to the `<li>` when `applicant.status === "accepted" && firstStatus !== "accepted"`. Nothing else changes.

**Files:** app/globals.css, components/ui/SuccessMessage.tsx (new), components/ui/Button.tsx, components/creator/CreatorProfileForm.tsx, components/brand/BrandProfileForm.tsx, components/brand/CampaignApplicants.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none (CSS and one small component)
**Manual steps:** none
**Stop and ask if:** a form's `saved` state stays true across later saves, so the button layer would not replay; `ApplicantCard` is not keyed by applicant, so its first status could belong to another row; the profile forms already use `Button`'s `loading`.

**Acceptance:**
- Saving the creator profile and the brand profile: the button shows green "Saved" with a tick for about 1.5 seconds and returns, keeping its width, and "Profile saved" appears with a tick that draws itself. Saving again replays both.
- Sending an offer from a campaign's applicants: the message appears with the drawn tick, and that applicant's card glows green and fades back once it shows "Offer sent". Reloading the page shows no glow.
- At 360px no horizontal scroll; with reduced motion on (DevTools rendering emulation), no button layer or glow shows, the tick is already drawn and the message is still there.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.5 Success feedback — profile saves confirm on the button and with a drawn tick; sent offers show the tick and the applicant card glows`
**Out of scope:** other forms and lists (M.6 onward, area by area), switching forms to `loading` and `danger`, toast notifications.
