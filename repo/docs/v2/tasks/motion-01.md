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
