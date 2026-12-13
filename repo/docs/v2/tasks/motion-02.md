# Motion specs 02: loading, errors, numbers and labels

Run in order, M.6 to M.9. Each one changes a shared component, so it reaches every screen that uses it. Screens are not edited one by one.

## Decisions

The owner chose these four on 2026-12-13, from a list of 20 interface transitions checked against `docs/v2/brand.md` (Shape, spacing and depth).

- **Same feel as motion-01:** `--ease-soft`, 200 to 320ms. Animate only `transform`, `translate`, `scale`, `opacity` and colours. The global reduced-motion rule in `app/globals.css` stays and wins.
- **Skeletons stay still.** The Live pill is the only motion in the app that repeats, so a skeleton has no shimmer and no pulse. The reveal is the M.4 `rise-list` fade that the lists already have.
- **Shake once.** A field shakes when its error appears. It never loops, and it does not replay while the same error stays on screen.
- **Numbers pop only where money is the headline:** the creator's earnings totals and wallet balance. Prices in lists stay still.
- **Labels roll.** When a button's text label changes (for example "Save profile" to "Saving…"), the new label rises into place. Nothing animates on page load. The M.1 spinner and the M.5 "Saved" layer stay as they are.
- Rejected for now, because they break brand.md: shimmer text, confetti, 3D tilt, gooey reveal and text reveal on scroll.

## M.6 Skeleton loading and reveal

**Goal:** on a slow connection, the creator and brand home pages and the creator orders list show still grey placeholder rows instead of a blank page or a line of "Loading" text, and the real rows then rise in.

**Reads:** this file's decisions, components/ui/States.tsx, components/creator/IncomingOrderList.tsx lines 124 to 130, app/creator/page.tsx lines 1 to 30 (`instant`, `fetchQuery` and `DashboardShell`)

**Build:**
- `components/ui/States.tsx`: add `SkeletonList({ rows = 3, label = "Loading…" })`. Render `<div role="status">` with an `sr-only` label and `rows` `aria-hidden` items. Each item is a `border-line bg-card rounded-(--radius-card) border p-4` block holding two bars: `h-4 w-2/3` and `mt-2 h-3 w-1/3`, both `rounded-full bg-line/60`. No animation.
- New `app/creator/loading.tsx` and `app/brand/loading.tsx`: `<DashboardShell role="creator">` (or `"brand"`), the same shell as the home page, holding an `aria-hidden` `h-7 w-48 rounded-full bg-line/60` title bar, then `<SkeletonList rows={3} />` with `mt-6`. The navigation shows at once and only the content waits.
- `IncomingOrderList.tsx`: replace the "Loading orders…" `<p>` with `<div className="mt-6"><SkeletonList rows={3} label="Loading orders…" /></div>`. Nothing else changes; the list already has `rise-list`.

**Files:** components/ui/States.tsx, app/creator/loading.tsx (new), app/brand/loading.tsx (new), components/creator/IncomingOrderList.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** Next reports an error about `loading.tsx` together with `instant = false` or `cacheComponents`; `DashboardShell` needs props the loading file cannot give.

**Acceptance:**
- With DevTools throttling set to "Slow 4G", opening /creator, /brand and the creator orders page shows grey still rows, and the real rows then rise in.
- At 360px no horizontal scroll. Screen readers hear the loading label.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.6 Skeleton loading and reveal — still placeholder rows on the creator and brand homes and creator orders; rows rise in`
**Out of scope:** skeletons for other pages, `LoadingState` (it keeps its spinner), any shimmer.

## M.7 Error shake

**Goal:** when a form field gets an error, the input shakes once and its border turns red, so the user sees which field is wrong.

**Reads:** this file's decisions, components/ui/Field.tsx, app/globals.css (motion tokens, M.5 keyframes, reduced-motion block)

**Build:**
- `app/globals.css`: `@keyframes field-shake`: `translate` 0, -4px, 4px, -3px, 2px, 0 at 0%, 20%, 40%, 60%, 80%, 100%. Add `@utility shake { animation: field-shake 320ms var(--ease-soft); }`.
- `components/ui/Field.tsx`: the control's wrapper `<div className="mt-1.5">` gets `shake` while `error` is set. Do not key or remount it, because that would drop focus and typed text. Add `aria-invalid:border-danger` to `inputClass`. The error `<p>` fades in with the existing `msg-in` keyframes over `--duration-base`.

**Files:** app/globals.css, components/ui/Field.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a form passes an error to `Field` on first render (it would shake on page load).

**Acceptance:**
- Submitting the brand profile form with an empty business name: that input shakes once, its border is red and the message fades in. Fixing the field and breaking it again shakes again.
- With reduced motion on, nothing moves, and the red border and message still show.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.7 Error shake — fields shake once with a red border when an error appears; message fades in`
**Out of scope:** form-level error messages outside `Field`, inputs that do not use `Field`.

## M.8 Number pop-in

**Goal:** the creator's headline money (earnings paid, still to come, and the wallet balance) pops in when it first shows and again when it changes live.

**Reads:** this file's decisions, components/ui/Money.tsx, components/creator/HomeEarnings.tsx lines 24 to 36, components/creator/EarningsView.tsx lines 54 to 60 and 280 to 286, app/globals.css (motion tokens)

**Build:**
- `app/globals.css`: `@keyframes num-pop { from { opacity: 0; translate: 0 0.3em; scale: 0.92; } }` and `@utility pop-num { display: inline-block; animation: num-pop 320ms var(--ease-soft) both; }`.
- `components/ui/Money.tsx`: new prop `pop?: boolean`. When true, the span gets `key={amount}` and `pop-num`, so a new amount remounts and pops again. With `pop` off, output is unchanged.
- Pass `pop` to the two `Money` in HomeEarnings' `<dl>` and to the `total` and `wallet.balance` amounts in EarningsView. Nothing else changes.

**Files:** app/globals.css, components/ui/Money.tsx, components/creator/HomeEarnings.tsx, components/creator/EarningsView.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** an amount with `pop` sits inside a list that remounts on every update.

**Acceptance:**
- Signed in as a creator, the home earnings card and the earnings page totals rise in and settle within about a third of a second. Other prices do not move.
- With reduced motion on, the numbers just appear.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.8 Number pop-in — creator earnings totals and wallet balance pop in and pop again when they change`
**Out of scope:** counting digits up, admin and brand totals, prices in lists.

## M.9 Button label swaps

**Goal:** when a button's text label changes (Save to Saving… to Save, Send to Sending…), the new label rises into place instead of snapping.

**Reads:** this file's decisions, components/ui/Button.tsx, app/globals.css (motion tokens)

**Build:**
- `app/globals.css`: `@keyframes label-in { from { opacity: 0; translate: 0 6px; } }` and `@utility label-roll { display: inline-block; animation: label-in var(--duration-base) var(--ease-soft) both; }`.
- New client component `components/ui/SwapText.tsx`: `SwapText({ text }: { text: string })`. It keeps the previous text and a change count in state, updated during render when `text` differs (React's "adjust state when a prop changes" pattern, with no effect and no ref). It renders `<span key={count} className={count ? "label-roll" : undefined}>{text}</span>`, so the first render never animates.
- `components/ui/Button.tsx`: in `Label`, when `children` is a string, render `<SwapText text={children} />` in place of `children`, on the plain path and the arrow path. Nothing else changes.

**Files:** app/globals.css, components/ui/SwapText.tsx (new), components/ui/Button.tsx, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** lint flags setting state during render; a button changes its label on every keystroke.

**Acceptance:**
- Saving the creator or brand profile: "Saving…" rises in, then the label returns the same way before the M.5 "Saved" layer covers it. Page load shows no label motion.
- With reduced motion on, labels change at once.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `M.9 Button label swaps — changed button labels rise into place; none on page load`
**Out of scope:** labels that are not plain strings, the arrow swap, the loading spinner.
