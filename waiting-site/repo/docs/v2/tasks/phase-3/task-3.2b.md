## 3.2b Hire flow UI

**Goal:** from a creator's public page, a brand picks one of its briefs and an order type, sends the order, and sees it on its briefs list.

**Reads:** spec 3.2a, convex/orders.ts, convex/briefs.ts, convex/creators.ts (`getPublic` only), app/creators/[profileId]/page.tsx, app/brand/briefs/page.tsx, components/brand/BriefForm.tsx (pattern for form layout and errors)

**Build:**
- `app/creators/[profileId]/page.tsx`: the disabled "Hire this creator (Coming soon)" button becomes a link to `/brand/hire/<profileId>` with the same size and full width on phones. Signed-out visitors reach sign-in through `proxy.ts` (no proxy change).
- `app/brand/hire/[profileId]/page.tsx`: brand-only (redirect like `app/brand/page.tsx`). Loads the creator with `getPublic` and calls `notFound()` for `null`. Shows the creator's name and price.
- `components/brand/HireForm.tsx`: choose one of the brand's briefs (from `listMine`); with none, show "Write a brief first" linking to `/brand/briefs/new`. Order type as radio buttons: `post_on_page` ("The creator posts the video on their own page"), `deliver_to_brand` ("The creator sends you the video file"), `both`. Summary of price and platform fee using `PLATFORM_FEE_PERCENT`, labelled as an estimate the server confirms. Submit calls `orders.create` with a pending state; a server error (for example the duplicate message) shows under the form. On success go to `/brand/briefs`.
- `app/brand/briefs/page.tsx`: under each brief, list its orders from `listForBrief`: "Sent to <creator> — waiting for payment" plus order type and price.

**Files:** app/creators/[profileId]/page.tsx, app/brand/hire/[profileId]/page.tsx, components/brand/HireForm.tsx, app/brand/briefs/page.tsx, docs/v2/STATUS.md
**Data:** none (uses 3.2a)
**Config:** `PLATFORM_FEE_PERCENT`
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** the hire page needs creator data that `getPublic` does not return, or the creator page loses `instant = false`

**Acceptance:**
- A brand with a brief opens an approved creator's page, taps "Hire this creator", picks the brief and `post_on_page`, sends, and sees "Sent to <creator> — waiting for payment" on `/brand/briefs`.
- Sending the same brief to the same creator again shows "You already sent this brief to this creator."
- A creator account opening `/brand/hire/<profileId>` is redirected; a malformed profile ID shows the 404 page.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `3.2 Hire flow creates an order with an order type — orders table, orderMachine started (draft to awaiting_payment), hire page from the creator profile`
**Out of scope:** cancelling an order, checkout (4.4), an order detail page (4.8), writing a brief inside the hire page.
