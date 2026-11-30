## 5.2 Brand reviews the preview: approve, request changes or open a dispute

**Goal:** both sides can stream every version of the video through short-lived signed URLs, following the access table in tech-stack.md section 6. The brand can approve a draft (`draft_submitted` to `draft_approved`) or open a dispute with a reason. "Request changes" is built in 5.3, and approving a `deliver_to_brand` video in 5.6.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 5 (`disputes`), 6 (Signed URLs, Who can access what) and 7 (`draft_submitted`, `disputed` rows); convex/deliveries.ts, convex/deliveryActions.ts, convex/sampleActions.ts (`getPlaybackUrl`, model), convex/samples.ts (`getForPlayback`, model), convex/orderMachine.ts, convex/lib/roles.ts, convex/deliveries.test.ts, components/video/SignedVideo.tsx, components/orders/DeliveryPanel.tsx, components/brand/BrandOrderView.tsx

**Build:**
- `convex/schema.ts`: `disputes` as in section 5. `fromStatus` reuses the order status validator, `status` is a `v.union`. Indexes `by_order`, `by_status`.
- `convex/deliveries.ts`:
  - Exported plain function `deliveryAccess({ status, orderType }, viewer)`, where `viewer` is `brand`, `creator` or `admin`. It returns `"original"`, `"preview"` or `null`. Creators and admins always get `"original"`. Brands follow the section 6 table exactly.
  - internal `getForPlayback({ deliveryId })`: the `ready` delivery, its order's `status`, `orderType`, `brandId` and `creatorId`, and the caller's ID and role. Returns `null` if the delivery is missing or not `ready`.
  - `approve({ orderId })`: `requireRole(ctx, ["brand"])` on the caller's own order, status `draft_submitted` only (other statuses: "This draft is not waiting for your review."). Calls `transition` to `draft_approved` as `brand`.
  - `openDispute({ orderId, reason })`: brand, own order. The trimmed reason must be 1 to `ORDER_TEXT_MAX_CHARS` characters. Inserts a `disputes` row (`openedBy`, `fromStatus` = current status, `status: "open"`, `createdAt`), then calls `transition` to `disputed` as `brand`. The machine rejects any status it does not allow.
  - `disputeForOrder({ orderId: v.string() })` query: the newest dispute's `reason`, `status` and `createdAt` for the order's brand or creator. Returns `null` for anyone else, for a malformed ID, or when there is none.
- `convex/deliveryActions.ts`: `getPlaybackUrl({ deliveryId })` works out the viewer side (the order's brand or creator, or `admin` by role). A `null` from `deliveryAccess` throws "This video is not available." It signs `previewKey` for `"preview"` and `originalKey` for `"original"`, and returns `{ url, expiresAt }` like samples.
- `components/video/SignedVideo.tsx`: also accepts `deliveryId` instead of `sampleId` (exactly one), and calls the matching action. Sample players stay unchanged.
- `components/orders/DeliveryPanel.tsx`:
  - Each version has a player. Only the newest loads on open; older versions have a "Watch" button, so a slow phone loads one video at a time.
  - Brand at `draft_submitted`: "Approve draft" with an inline confirm ("The creator will post it next. This can't be undone."), and "Open a dispute" with a reason box, counter and inline confirm.
  - Brand at `delivered`: a line saying approval comes in a later update.
  - At `disputed`, both sides see "Dispute open: <reason>. An admin will review it." Creator at `draft_submitted`: "Waiting for the brand's review". At `draft_approved`: "Draft approved".
- `components/brand/BrandOrderView.tsx`: render `DeliveryPanel` from `in_progress` on. In `in_progress` the brand sees "No draft yet".

**Files:** convex/schema.ts, convex/deliveries.ts, convex/deliveryActions.ts, convex/deliveries.test.ts, components/video/SignedVideo.tsx, components/orders/DeliveryPanel.tsx, components/brand/BrandOrderView.tsx, docs/v2/STATUS.md
**Data:** `disputes` (new), indexes `by_order`, `by_status`; reads `deliveries`; writes `orders`, `orderEvents` through `transition`
**Config:** `ORDER_TEXT_MAX_CHARS`, `PLAYBACK_URL_TTL_SECONDS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** the access table in section 6 seems wrong for a case, a dispute needs to be closed or a timer paused (6.3, 5.7), or the work goes past 300 changed lines

**Acceptance:**
- convex-test, `deliveryAccess`:
  - Brand: `null` at `in_progress` and `cancelled`.
  - Brand: `"preview"` at `draft_submitted`, `disputed` and `live_period` (`post_on_page`).
  - Brand: `"original"` at `paid_out` (`deliver_to_brand`) and `completed` (`both`).
  - Creator and admin: `"original"` at every one of these.
- convex-test, approve and dispute:
  - `approve` by the brand moves `draft_submitted` to `draft_approved`.
  - `approve` is rejected for the creator, for another brand and on a `delivered` order.
  - `openDispute` saves `fromStatus: "draft_submitted"` and moves the order to `disputed`.
  - `openDispute` is rejected with an empty reason and on an `in_progress` order.
  - `disputeForOrder` returns `null` for an unrelated brand.
- In the browser, in two windows: the brand plays the creator's draft, approves it, and the creator's page shows "Draft approved" without a reload. On another order, a dispute shows its reason on both pages.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.2 Brand reviews the preview — deliveryAccess from the section 6 table, signed delivery playback, approve draft, disputes table with fromStatus, DeliveryPanel on both order pages`
**Out of scope:** request changes (5.3), approving `delivered` and downloading the original (5.6), auto-approve and its countdown (5.7), resolving disputes (6.3), watermarked previews (7.4).
