## 5.6 `deliver_to_brand` orders: payout on approval and original released

**Goal:** the brand approves a delivered video. The order moves `delivered` to `approved` to `paid_out` in one step, and the creator's share is released. The brand can then download the original file, and so can a `both` order's brand once it is `completed`.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 6 (Signed URLs, Who can access what) and 7 (`delivered`, `approved` rows, Money rules); convex/deliveries.ts (`approve`, `deliveryAccess`, `listForOrder`), convex/deliveryActions.ts (`getPlaybackUrl`), convex/lib/r2.ts, convex/orderMachine.ts, convex/deliveries.test.ts, components/orders/DeliveryPanel.tsx, https://developers.cloudflare.com/r2/api/s3/presigned-urls/

**Build:**
- `convex/deliveries.ts`:
  - Exported helper `approveDelivered(ctx, orderId, actor)`: calls `transition` to `approved` as `actor`, then to `paid_out` as `system`. The machine writes `release` = `price - platformFee` and `fee` = `platformFee`. 5.7 reuses this helper.
  - `approve` now also accepts `delivered` and calls `approveDelivered` with `brand`. `draft_submitted` still goes to `draft_approved`.
  - `listForOrder` adds `canDownload`: true when `deliveryAccess` gives the caller `"original"` and the order is `approved`, `paid_out`, or `completed` for a `both` order. Creators keep their own copy, so their panel never shows the button.
- `convex/lib/r2.ts`: `presignGet(key, downloadName?)`. With a name, it adds a signed `response-content-disposition=attachment; filename="<name>"`. Without one, it behaves exactly as now.
- `convex/deliveryActions.ts`: `getDownloadUrl({ orderId })`. The brand of the order only, and `deliveryAccess` must give `"original"`. Signs the newest `ready` delivery's `originalKey` with the name `<title-slug>-v<version>.<ext>`, where the slug is the brief title in lowercase letters, digits and hyphens, at most 40 characters (`video` if empty). Returns `{ url, expiresAt }`.
- `components/orders/DeliveryPanel.tsx`:
  - Brand at `delivered`: "Approve and pay", with an inline confirm: "Releases ৳<price - platformFee> to the creator and unlocks the original file." Request changes and dispute stay next to it.
  - Brand when `canDownload`: a "Download original" button that fetches the URL on tap and then opens it. Show an error if the link expired before the tap ("Try again").
  - Creator at `paid_out`: "Paid ৳<price - platformFee>".

**Files:** convex/lib/r2.ts, convex/deliveries.ts, convex/deliveryActions.ts, convex/deliveries.test.ts, components/orders/DeliveryPanel.tsx, docs/v2/STATUS.md
**Data:** reads `deliveries`, `briefs`. Writes `orders`, `ledgerEntries` and `orderEvents` through `transition`.
**Config:** `PLAYBACK_URL_TTL_SECONDS` (download URLs use the same lifetime)
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:**
- R2 rejects the signed `response-content-disposition`;
- the brand should get older versions too, or a public or long-lived link seems needed (never).

**Acceptance:**
- convex-test, at price 999 (fee 200):
  - `approve` on a `delivered` order ends in `paid_out`, with `release` 799 and `fee` 200, and events `approved` by `brand` and `paid_out` by `system`.
  - `listForOrder` gives the brand `canDownload` true at `paid_out`, false at `delivered`, false on a `post_on_page` order at `completed`, and true on a `both` order at `completed`.
  - The creator never gets `canDownload` true.
- In the browser, in two windows, on a `deliver_to_brand` order: the brand approves, both timelines show "Creator paid", and "Download original" saves the MP4 with the expected file name. Opening the same URL after `PLAYBACK_URL_TTL_SECONDS` returns 403.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.6 deliver_to_brand orders — approveDelivered (approved then paid_out with the full release), signed attachment download of the original for the brand, Download original in DeliveryPanel`
**Out of scope:** auto-approve of delivered videos (5.7), downloads for `post_on_page` orders, older versions, watermarked previews (7.4).
