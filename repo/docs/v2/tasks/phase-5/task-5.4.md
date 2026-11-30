## 5.4 Post flow: post link and screenshot, brand confirmation, upfront release

**Goal:** after the draft is approved, the creator posts it on their own page and submits the post link with 1 to 3 screenshots (`draft_approved` to `posted`). The brand checks the post and confirms it (`posted` to `live_period`). Confirming releases the upfront share and starts the live period.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 4, 5 (`posts`), 6 (Storage, proof screenshots) and 7 (`draft_approved`, `posted` rows, Money rules); convex/deliveries.ts and convex/deliveryActions.ts (model for the mutation and action split), convex/lib/r2.ts, convex/lib/validation.ts (`PLATFORMS`, `assertHttpsUrl`), convex/lib/orderRules.ts (`splitPayout`), convex/orderMachine.ts, convex/deliveries.test.ts (model for tests), components/orders/DeliveryPanel.tsx (model for layout), components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx

**Build:**
- `convex/schema.ts`: `posts` as in section 5, all fields including the optional ones 5.5 fills. `platform` and `status` are `v.union`s. Index `by_order`.
- `convex/lib/config.ts`: add `STAY_UP_DAYS` (14), `PROOF_CONTENT_TYPES`, `PROOF_MAX_BYTES` (5 MB), `MAX_PROOF_IMAGES` (3).
- `convex/posts.ts`. Mutations, queries and its R2 actions all go here.
  - internal `allowProofUpload({ orderId, contentType, sizeBytes })`: the order's creator, at `draft_approved`. The type must be in `PROOF_CONTENT_TYPES` and the size whole, positive and at most `PROOF_MAX_BYTES`.
  - action `createProofUploadUrl` calls it, then signs a PUT for `orders/<orderId>/proof/<uuid>.<ext>` and returns `{ key, uploadUrl }`.
  - internal `insertPost({ orderId, platform, postUrl, proofKeys })`: the order's creator, at `draft_approved`, with no post yet.
    - `platform` must be one of the platforms on the creator's profile `socialAccounts`.
    - `postUrl` must pass `assertHttpsUrl`, and its host must match the platform: `facebook.com` or `fb.watch`; `instagram.com`; `tiktok.com`; `youtube.com` or `youtu.be`. Subdomains such as `www.` and `m.` are allowed. Keep this map local to the file.
    - `proofKeys`: 1 to `MAX_PROOF_IMAGES`, no repeats, each starting with `orders/<orderId>/proof/`.
    - Inserts with `postedAt` now and `status: "live"`, then calls `transition` to `posted` as `creator`.
  - action `submitPost` HEADs each key (any status other than 200 gives "A screenshot did not upload. Please add it again."), then calls `insertPost`.
  - Exported helper `confirmPost(ctx, order, actor)`: sets `liveUntil` = `postedAt` + `STAY_UP_DAYS`, and `brandConfirmedAt` when the actor is `brand`. Then calls `transition` to `live_period`; the machine writes the upfront `release` and `fee`. 5.7 reuses this helper.
  - `confirm({ orderId })`: `requireRole(ctx, ["brand"])` on the caller's own order at `posted`. Calls `confirmPost`.
  - `getForOrder({ orderId: v.string() })` query, for the order's brand or creator (`null` otherwise, or for a malformed ID). Returns:
    - for the creator, `creatorPlatforms`, even before there is a post;
    - when a post exists: `platform`, `postUrl`, `postedAt`, `liveUntil`, `status`, `brandConfirmedAt` and `proofCount`.
    - It never returns keys.
  - action `getProofUrl({ orderId, kind: "proof", index })`: allowed for the order's brand or creator, or an admin. Signs a GET for `proofKeys[index]` and returns `{ url, expiresAt }`. 5.5 adds the other kinds.
- `components/orders/PostPanel.tsx` (props `orderId`, `status`, `orderType`, `viewer`, `price`, `platformFee`):
  - Creator at `draft_approved`: a short checklist ("Post the approved video from your own copy, on your page, with the brand's tags"). Then a platform picker from `creatorPlatforms`, the post link, and a picker for 1 to 3 screenshots with client checks and a preview of each. "Submit post" uploads each screenshot, then submits.
  - Both sides once posted: the link opens in a new tab with `rel="noopener noreferrer"`. "Show screenshots" loads the signed images.
  - Brand at `posted`: "Confirm the post is live" with an inline confirm that names the upfront amount from `splitPayout` ("Releases ৳<upfrontRelease> to the creator").
  - Both sides at `live_period`: "Live until <liveUntil>".
- `components/brand/BrandOrderView.tsx` and `components/creator/CreatorOrderView.tsx`: render `PostPanel` for `post_on_page` and `both` orders from `draft_approved` on.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/posts.ts, convex/posts.test.ts, components/orders/PostPanel.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, docs/v2/STATUS.md
**Data:** `posts` (new), index `by_order`. Writes `orders`, `ledgerEntries` and `orderEvents` through `transition`.
**Config:** adds `STAY_UP_DAYS`, `PROOF_CONTENT_TYPES`, `PROOF_MAX_BYTES`, `MAX_PROOF_IMAGES`; uses `UPLOAD_URL_TTL_SECONDS`, `PLAYBACK_URL_TTL_SECONDS`, `UPFRONT_PERCENT` (through `splitPayout`)
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema. If image PUTs fail with a CORS error, the user adds the image content types to the bucket's CORS rule.
**Stop and ask if:**
- the brand needs a way to reject a post (open question in section 10);
- checking the post automatically seems needed (never scrape or call Meta);
- the work goes past 300 changed lines.

**Acceptance:**
- convex-test (`convex/posts.test.ts`), calling the internal functions:
  - `insertPost` with a Facebook link and 2 keys stores the post and moves the order to `posted`.
  - Each of these is rejected:
    - a platform the creator doesn't list;
    - an `instagram.com` link for `facebook`;
    - an `http://` link;
    - 0 keys, or 4 keys;
    - a key from another order;
    - a second post;
    - a brand caller;
    - an order at `draft_submitted`.
  - `confirm` by the brand at price 999 writes a `release` of 399 and a `fee` of 100, and sets `liveUntil` to `postedAt` plus 14 days.
  - `confirm` by the creator is rejected.
  - `getForOrder` returns `null` for an unrelated brand and has no key fields.
- In the browser, in two windows: the creator submits a link and a screenshot, the brand sees both without a reload and confirms, and both timelines show "Post is live" with "Released to creator" equal to the `upfrontRelease` the confirm named.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.4 Post flow — posts table, proof screenshots in R2, post link checked against the platform, brand confirmation releasing the upfront share and setting liveUntil, PostPanel on both order pages`
**Out of scope:** insights, completion and early removal (5.5), auto-confirm (5.7), the paid-partnership reminder (7.9), scraping or Meta API checks, cleanup of screenshots that were uploaded but never submitted.
