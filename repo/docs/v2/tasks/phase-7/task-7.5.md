# 7.5 Ratings and creator track record

Decisions: task-7.1.md. Formulas: tech-stack.md section 7, "Track record".

## 7.5a Ratings and track record backend

**Goal:** a brand rates a finished order once, and each creator's record is kept up to date.

**Reads:** task-7.1.md decisions; tech-stack.md sections 4, 5 (`ratings`, Phase 7 fields) and 7 (Track record); convex/schema.ts, convex/lib/config.ts, convex/orderMachine.ts, convex/lib/roles.ts, convex/earnings.test.ts (model for tests)

**Build:**
- `convex/schema.ts`: `ratings` and `creatorProfiles.trackRecord?`. `convex/lib/config.ts`: add `RATING_MIN`, `RATING_MAX`, `TRACK_RECORD_MIN_ORDERS`.
- `convex/lib/trackRecord.ts`:
  - `rebuildTrackRecord(ctx, creatorId)`: recomputes every number from the creator's closed orders, their events and their ratings, and patches the profile. No profile: does nothing. Safe to run again.
  - `publicTrackRecord(record)`: `{ finished, ratingCount, averageRating, onTimePercent, revisionPercent }`. The average (one decimal) is `null` without ratings. Both percents are `null` while `delivered + missed` is below `TRACK_RECORD_MIN_ORDERS`; revision is also `null` when `delivered` is 0.
- `convex/orderMachine.ts`: after the event is written, `transition` calls `rebuildTrackRecord` when the new status is closed.
- `convex/ratings.ts`: `rate({ orderId, stars, comment? })`: `requireRole` brand, own order, `completed` or `paid_out`, whole stars in range, trimmed comment up to `ORDER_TEXT_MAX_CHARS`, one per order. Then rebuilds. `getForOrder({ orderId: v.string() })`: for the order's brand or creator, `{ canRate, rating }`; `null` for anyone else. Internal `backfill` rebuilds every creator profile.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/lib/trackRecord.ts, convex/orderMachine.ts, convex/ratings.ts, convex/ratings.test.ts, docs/v2/STATUS.md
**Data:** `ratings` (new), `creatorProfiles.trackRecord?` (new)
**Config:** adds `RATING_MIN`, `RATING_MAX`, `TRACK_RECORD_MIN_ORDERS`; uses `ORDER_TEXT_MAX_CHARS`
**Allowed new dependencies:** none
**Manual steps:** after the push, the owner runs `npx convex run ratings:backfill` once on each deployment
**Stop and ask if:** the record seems to need values that orders and events do not hold

**Acceptance:**
- convex-test: 3 delivered orders (one with a revision) and 1 missed deadline give on time 75% and revisions 33%. With 2 orders both are `null`. An order that expired before acceptance changes nothing.
- A 4 and a 5 average 4.5. A second rating, 0, 6, 4.5 stars, another brand, the creator and an open order are all rejected.
- Running `backfill` twice gives the same record.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.5a Ratings and track record backend — one rating per finished order, trackRecord rebuilt when an order closes, backfill`

**Out of scope:** editing ratings, creators rating brands, sorting by rating, ranks (10.12 adds its own `completedOrders`).

## 7.5b Ratings and track record UI

**Goal:** brands rate finished orders, and the directory and creator pages show the record.

**Reads:** task-7.1.md decisions; brand.md (Colour, Voice); convex/ratings.ts, convex/lib/trackRecord.ts, convex/creators.ts, components/ui/Button.tsx, components/ui/Field.tsx, and the files below

**Build:**
- `convex/creators.ts`: `publicFields` adds `trackRecord: publicTrackRecord(...)`. The stored counts stay private.
- `components/creator/TrackRecord.tsx`: "4.5 from 2 ratings", "On time 75%", "Revisions on 33% of orders", "N orders finished". Null values are left out; with nothing finished it shows "New creator" in a neutral tone.
- The component goes on the directory card (compact) and the creator page.
- `components/orders/RatingPanel.tsx`: for the brand, a star radio group with labels and an optional comment; once sent, the read-only rating. Rendered by `BrandOrderView`.

**Files:** convex/creators.ts, components/creator/TrackRecord.tsx, components/orders/RatingPanel.tsx, components/brand/BrandOrderView.tsx, app/creators/page.tsx, app/creators/[profileId]/page.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** uses `RATING_MIN`, `RATING_MAX`
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand with a completed order (7.1b gives one)
**Stop and ask if:** comments seem to belong on the public page

**Acceptance:**
- A brand rates a completed order and sees its rating after a reload. The creator page shows the new average. An open order shows no form.
- A creator with nothing finished shows "New creator".
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.5b Ratings and track record UI — rating form on finished brand orders, track record on directory cards and creator pages`

**Out of scope:** public comments, showing the rating on the creator's order page, rating filters.

## 7.5c Make rating easy to find

**Goal:** a brand sees the rating card first on a finished order, and the briefs list asks for ratings. Owner decision, 2026-12-03.

**Reads:** convex/ratings.ts, convex/orders.ts (`listForBrief`), and the files below

**Build:**
- `components/brand/BrandOrderView.tsx`: render `RatingPanel` straight under the order summary, above the timeline, on `completed` and `paid_out` orders. This replaces its place below the status line in 7.5b.
- `components/orders/RatingPanel.tsx`: the card gets `id="rate"` so a link can open the page at it.
- `convex/orders.ts`: each `listForBrief` row adds `canRate`: true for a `completed` or `paid_out` order with no rating.
- `app/brand/briefs/page.tsx`: a row with `canRate` shows a secondary "Rate <creator>" button linking to `/brand/orders/<orderId>#rate`, like "Pay now".

**Files:** components/brand/BrandOrderView.tsx, components/orders/RatingPanel.tsx, convex/orders.ts, convex/orders.test.ts, convex/ratings.test.ts, app/brand/briefs/page.tsx, docs/v2/tasks/phase-7/task-7.5.md, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand with a completed order
**Stop and ask if:** the list needs data `listForBrief` cannot read

**Acceptance:**
- convex-test: `canRate` is true for a finished unrated order, false once rated and false for an open order.
- On a finished order the rating card is the second card on the page. "Rate <creator>" on /brand/briefs opens the order at the card and disappears after rating.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.5c Make rating easy to find — rating card at the top of finished orders, "Rate <creator>" on the briefs list`

**Out of scope:** notifications asking for a rating, a dashboard card, reminders.
