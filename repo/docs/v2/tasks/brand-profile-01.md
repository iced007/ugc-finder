# Profiles: required fields, private contact details and the brief gate

Goal of the phase: brand and creator profiles hold what an order needs (a social link, a private phone, a shipping address, a payout number, a brand logo), private details are never shown to the other side or the public, errors are readable, and a brand cannot create a brief until its profile is complete.

Decisions behind this phase (owner, 2026-12-04). Defaults marked *default* were picked by the agent; the owner can change them before the task runs.

- **Brand required:** `businessName` and at least one of `facebookPageUrl`, `instagramUrl`, `tiktokUrl`, `youtubeUrl`. `category` stays required as today. Everything else is optional.
- **Creator required:** what is required today, plus at least one social account. No platform twice.
- **Links match the platform:** a Facebook link must be on `facebook.com` or `fb.com`, Instagram on `instagram.com`, TikTok on `tiktok.com`, YouTube on `youtube.com` or `youtu.be` (with or without `www.` or `m.`). One helper, used by both profiles.
- **Private fields:** `brandProfiles.brandEmail?`, `brandProfiles.contactPhone?`, `creatorProfiles.contactPhone?`, `creatorProfiles.shippingAddress?`, `creatorProfiles.payoutMethod?`, `creatorProfiles.payoutNumber?`. Only the owner's own `getMine`, admin queries, and the exceptions named in a task may return them. Each form says under the field: "Only the JORA team can see this." (the address and phone add "and brands you ship with").
- **Brand email** *default*: separate from the account email on `users`; the form pre-fills it from `users.email` when empty. Optional.
- **Phone** *default*: Bangladesh mobile only. Accept `01XXXXXXXXX`, `+8801XXXXXXXXX` or `8801XXXXXXXXX`, store the 11 digits `01[3-9]XXXXXXXX`. Optional on both profiles, but required to accept a product order (BP.5).
- **Payout** *default*: `payoutMethod` is `bkash`, `nagad` or `rocket`; `payoutNumber` is a phone in the format above. Required to withdraw (BP.6). Payments stay simulated.
- **Logo** *default*: one image per brand in the private R2 bucket, shown to the brand and to creators on the brand's orders through signed URLs (tech-stack.md section 6 rules).
- **Creator photo** (owner, 2026-12-04): one photo per creator in the private R2 bucket, shown wherever the creator appears (directory, public page, landing cards, applicant cards, brand order page, admin review) through signed URLs, but to the public only while the creator is approved. No separate photo review (owner decision): creators already need approval to be public, and admins see the photo when they approve. Same size and type limits as the logo (`PROFILE_IMAGE_MAX_BYTES`, `PROOF_CONTENT_TYPES`). Without a photo, show initials.
- **Complete profile:** `isBrandProfileComplete` in `convex/lib/brandProfile.ts` and `isCreatorProfileComplete` in `convex/lib/creatorProfile.ts` are the only completeness checks. Existing brands stay complete. Existing approved creators with no social account stay approved but see the A.7 "incomplete" badge until they add one; no backfill.
- **Readable errors:** every rule a user can break throws `ConvexError` with a plain message. A plain `Error` reaches the client only as "Server Error".
- **Limits** move to `convex/lib/config.ts`; no length or size is written into a function or form.
- **Briefs already saved** by brands whose profile is now incomplete stay as they are. Campaigns (`campaigns.create`) and hires (`orders.create`) both need an existing brief, so the brief gate covers them.

## BP.1 Shared profile rules

**Goal:** profile limits live in config, and one helper checks that a link is on its platform.

**Reads:** tech-stack.md section 4, convex/lib/validation.ts, convex/lib/couriers.ts (`normalizeBdPhone` only).

**Build:**
- `convex/lib/config.ts`: `BUSINESS_NAME_MIN_CHARS` 2, `BUSINESS_NAME_MAX_CHARS` 80, `DISPLAY_NAME_MIN_CHARS` 2, `DISPLAY_NAME_MAX_CHARS` 80, `BIO_MAX_CHARS` 1000 (today's values, nothing changes for users).
- `convex/lib/validation.ts`: `PLATFORM_HOSTS` (decisions above), `assertPlatformUrl(url, platform)` (https and a matching host, `ConvexError` "That link is not a <Platform> link."), and `PAYOUT_METHODS`. Phones use the existing `normalizeBdPhone` in `convex/lib/couriers.ts` (shipments already use it); do not add a second one.
- `convex/lib/validation.test.ts`: cases for each host, `http://`, a wrong host, and a link with no host.
- tech-stack.md section 4: add the five limits.

**Files:** convex/lib/config.ts, convex/lib/validation.ts, convex/lib/validation.test.ts (new), docs/v2/tech-stack.md, docs/v2/STATUS.md

**Data:** none
**Config:** the five names above (added)
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** `assertHttpsUrl` throws something other than a plain `Error` that callers depend on.

**Acceptance:**
- `npm test` passes the new validation cases; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `BP.1 Shared profile rules — profile limits in config, assertPlatformUrl, PAYOUT_METHODS`

**Out of scope:** using the helpers in any profile (BP.2, BP.4).

## BP.2 Brand profile: social links, private email and phone

**Goal:** a brand saves a business name, one or more business social links, and an optional private email and phone.

**Reads:** tech-stack.md section 5 (`brandProfiles`), convex/lib/validation.ts, convex/lib/roles.ts.

**Build:**
- Schema: `facebookPageUrl` becomes optional; add `instagramUrl?`, `tiktokUrl?`, `youtubeUrl?`, `brandEmail?`, `contactPhone?`.
- `convex/lib/brandProfile.ts`: `isBrandProfileComplete(profile)`.
- `brandProfiles.upsertMine`: trim; empty means missing; `assertPlatformUrl` per link; `brandEmail` lowercased after an `x@y.z` check; `contactPhone` through `normalizeBdPhone`; config limits for the name; `ConvexError("Add at least one social link for your business.")` with no link; every error a `ConvexError`.
- `getMine` also returns the account email (for the pre-fill) when `brandEmail` is missing.
- `lib/validation/brandProfile.ts`: the same rules in Zod.
- `BrandProfileForm.tsx`: "Business social links" group (Facebook page, Instagram, TikTok, YouTube) with the hint "Add at least one."; "Business email (optional)" and "Phone (optional)" with the private note.
- tech-stack.md section 5: update the `brandProfiles` row.

**Files:** convex/schema.ts, convex/lib/brandProfile.ts (new), convex/brandProfiles.ts, convex/brandProfiles.test.ts (new), lib/validation/brandProfile.ts, components/brand/BrandProfileForm.tsx, docs/v2/tech-stack.md, docs/v2/STATUS.md

**Data:** `brandProfiles` gains `instagramUrl?`, `tiktokUrl?`, `youtubeUrl?`, `brandEmail?`, `contactPhone?`; `facebookPageUrl` becomes optional.
**Config:** `BUSINESS_NAME_MIN_CHARS`, `BUSINESS_NAME_MAX_CHARS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema.
**Stop and ask if:** typecheck fails outside **Files** because `facebookPageUrl` is optional (list the files); or a query other than `getMine` and admin queries returns a whole `brandProfiles` document (grep `query("brandProfiles")`, read only those lines).

**Acceptance:**
- convex-test: only an Instagram link saves; no link is rejected with the "at least one social link" message; an Instagram field holding a YouTube link is rejected; `brandEmail` saves lowercase; `+8801712345678` saves as `01712345678`; a creator calling `upsertMine` is rejected.
- In the browser: the four links, the hint and the private notes show; the email is pre-filled for a new profile; a save with no link shows the error inline; values persist after reload.
- Usable at 360px with no horizontal scroll; tap targets at least 44px.
- `npm run typecheck`, `npm run lint` and `npm test` pass.

**STATUS line:** `BP.2 Brand profile: social links, private email and phone — four platform-checked links with at least one required, private brandEmail and contactPhone, isBrandProfileComplete`

**Out of scope:** verifying the email or phone, showing links on a public page, the logo (BP.7).

## BP.3 Block briefs until the brand profile is complete

**Goal:** a brand with no profile or an incomplete one cannot create a brief, and sees why with a link to fix it.

**Reads:** convex/lib/brandProfile.ts, convex/lib/roles.ts.

**Build:**
- `briefs.create`: after `requireRole`, `ConvexError("Complete your brand profile before posting a brief.")` when the profile is missing or incomplete. Every other error a `ConvexError`.
- `users.profileStatus`: a brand is `complete` only when `isBrandProfileComplete` is true.
- `BriefForm.tsx`: read `brandProfiles.getMine`; when missing or incomplete, show "Complete your brand profile to post a brief." and a "Complete profile" link to `/brand/profile` instead of the form. Show `ConvexError` messages from `create` in the form's error area.

**Files:** convex/briefs.ts, convex/briefs.test.ts, convex/users.ts, components/brand/BriefForm.tsx, docs/v2/STATUS.md

**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** `isBrandProfileComplete` cannot be imported in `BriefForm.tsx` without pulling server code into the client.

**Acceptance:**
- convex-test: `create` rejects a brand with no profile and one with no social link, both with the "Complete your brand profile" message, and works for a complete profile; `profileStatus` returns `incomplete` for a brand with no social link.
- In the browser: a brand with no profile sees the message and link instead of the form; after saving a complete profile the form shows.
- Usable at 360px; 44px tap targets. `npm run typecheck`, `npm run lint` and `npm test` pass.

**STATUS line:** `BP.3 Block briefs until the brand profile is complete — ConvexError gate in briefs.create, profileStatus uses the helper, BriefForm profile prompt`

**Out of scope:** closing briefs already saved, blocking other brand actions.

## BP.4 Creator profile: required social, no duplicates, private phone

**Goal:** a creator profile needs at least one social account, takes each platform once with a link on that platform, and can hold a private phone.

**Reads:** tech-stack.md section 5 (`creatorProfiles`), convex/lib/validation.ts, convex/lib/roles.ts.

**Build:**
- Schema: `creatorProfiles.contactPhone?`.
- `convex/lib/creatorProfile.ts`: `isCreatorProfileComplete(profile)` (at least one social account).
- `creatorProfiles.upsertMine`: `ConvexError("Add at least one social account.")` with none; `ConvexError("Add each platform once.")` on a repeat; `assertPlatformUrl` for each `pageUrl`; `contactPhone` through `normalizeBdPhone`; config limits for name and bio; every error a `ConvexError`.
- `users.profileStatus`: a creator with no social account is `incomplete` (before the sample check).
- `lib/validation/creatorProfile.ts` and `CreatorProfileForm.tsx`: the same rules; the add-account control hides platforms already used; "Phone (optional)" with the private note.
- tech-stack.md section 5: update the `creatorProfiles` row.

**Files:** convex/schema.ts, convex/lib/creatorProfile.ts (new), convex/creatorProfiles.ts, convex/creatorProfiles.test.ts, convex/users.ts, lib/validation/creatorProfile.ts, components/creator/CreatorProfileForm.tsx, docs/v2/tech-stack.md, docs/v2/STATUS.md

**Data:** `creatorProfiles.contactPhone?`
**Config:** `DISPLAY_NAME_MIN_CHARS`, `DISPLAY_NAME_MAX_CHARS`, `BIO_MAX_CHARS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running.
**Stop and ask if:** a public query (doc comment `Public:`) returns the whole `creatorProfiles` document, which would leak `contactPhone`; or the change passes 300 lines (split the form into its own task).

**Acceptance:**
- convex-test: no social account rejected; two Instagram accounts rejected; a TikTok entry with a YouTube link rejected; a phone saves in the 11-digit form; `profileStatus` returns `incomplete` for a creator with a ready sample but no social account.
- In the browser: the add-account control hides used platforms; the phone note shows; errors show inline.
- Usable at 360px; 44px tap targets. `npm run typecheck`, `npm run lint` and `npm test` pass.

**STATUS line:** `BP.4 Creator profile: required social, no duplicates, private phone — at least one platform-checked account, each platform once, private contactPhone, isCreatorProfileComplete`

**Out of scope:** unapproving creators with no social account, Meta verification (Phase 9).

## BP.5 Creator shipping address for product orders

**Goal:** a creator keeps a private shipping address, must have one and a phone to accept a product order, and only that order's brand sees them.

**Reads:** tech-stack.md sections 5 and 7, convex/lib/validation.ts, convex/orders.ts `accept` (lines from `export const accept` to the next `export`), convex/shipments.ts `getForOrder` the same way.

**Build:**
- Schema: `creatorProfiles.shippingAddress?` (one text field). Config: `SHIPPING_ADDRESS_MAX_CHARS` 300.
- `creatorProfiles.upsertMine` and `CreatorProfileForm.tsx`: "Shipping address (for products brands send you)" with the note "Only JORA and brands you ship with can see this."
- `orders.accept`: for `keep` and `return_required` briefs, `ConvexError("Add your phone and shipping address in your profile before accepting.")` when either is missing.
- `shipments.getForOrder`: for the order's brand only, add `shipTo: { name, phone, address }` from the creator's profile while the order is between accept and the creator confirming receipt; never for anyone else.
- `ShipmentPanel.tsx`: show "Ship to" with name, phone (a `tel:` link) and address on the brand's side.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/creatorProfiles.ts, convex/orders.ts, convex/shipments.ts, convex/shipments.test.ts, components/creator/CreatorProfileForm.tsx, components/orders/ShipmentPanel.tsx, docs/v2/tech-stack.md, docs/v2/STATUS.md

**Data:** `creatorProfiles.shippingAddress?`
**Config:** `SHIPPING_ADDRESS_MAX_CHARS` (added; tech-stack.md section 4)
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** section 7 does not make the "accept to receipt" window clear in statuses; this task touches more than 8 code files or 300 lines (it lists 8 plus docs: propose a split before writing).

**Acceptance:**
- convex-test: accepting a `keep` order without an address is rejected with the message; with one it works; `getForOrder` returns `shipTo` to the order's brand and not to another brand or the creator; a `none` order needs no address.
- In the browser: the brand's shipment panel shows "Ship to"; the creator form shows the address and note.
- Usable at 360px; 44px tap targets. `npm run typecheck`, `npm run lint` and `npm test` pass.

**STATUS line:** `BP.5 Creator shipping address for product orders — private shippingAddress, required to accept keep and return_required orders, shown to that order's brand in ShipmentPanel`

**Out of scope:** structured districts or postcodes, courier booking.

## BP.6 Payout number for withdrawals

**Goal:** a creator saves a bKash, Nagad or Rocket number, and cannot withdraw without one.

**Reads:** tech-stack.md sections 5 and 8, convex/lib/validation.ts, convex/wallet.ts.

**Build:**
- Schema: `creatorProfiles.payoutMethod?` (`PAYOUT_METHODS`), `creatorProfiles.payoutNumber?`; `withdrawals.payoutMethod?` and `withdrawals.payoutNumber?` (a copy at the time of the withdrawal; missing on old rows).
- `wallet.setPayout` mutation (`requireRole` creator): method from `PAYOUT_METHODS`, number through `normalizeBdPhone`.
- `wallet.getMine`: also return the method and the number masked (`01•••••••78`).
- `wallet.withdraw`: `ConvexError("Add a bKash, Nagad or Rocket number before withdrawing.")` without one; copy both onto the withdrawal row. Still simulated: no real payment code.
- `EarningsView.tsx`: a "Payout number" card to set or change it, the masked number, and the withdraw button disabled with that message until it is set.

**Files:** convex/schema.ts, convex/wallet.ts, convex/wallet.test.ts, components/creator/EarningsView.tsx, docs/v2/tech-stack.md, docs/v2/STATUS.md

**Data:** the four fields above
**Config:** none (`PAYOUT_METHODS` is in validation.ts from BP.1)
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** admin queries list withdrawals and should show the number (the owner decides).

**Acceptance:**
- convex-test: `withdraw` without a payout number is rejected; with one it records the method and number; `getMine` never returns the full number; a brand calling `setPayout` is rejected.
- In the browser: setting a number shows it masked; the withdraw button works after.
- Usable at 360px; 44px tap targets. `npm run typecheck`, `npm run lint` and `npm test` pass.

**STATUS line:** `BP.6 Payout number for withdrawals — bKash, Nagad or Rocket number on the creator profile, masked in the wallet, required to withdraw`

**Out of scope:** real payouts, checking the number with the provider.

## BP.7 Brand logo

**Goal:** a brand uploads a logo that it and the creators on its orders can see.

**Reads:** tech-stack.md sections 4, 5 and 6, convex/lib/r2.ts, and in convex/posts.ts only the proof-screenshot upload functions (as the pattern for a presigned image upload).

**Build:**
- Config: `PROFILE_IMAGE_MAX_BYTES` 1 MB; content types reuse `PROOF_CONTENT_TYPES`.
- Schema: `brandProfiles.logoKey?`. Key: `brands/<userId>/logo/<uuid>.<ext>`.
- `convex/brandLogo.ts`: `createUpload` (brand only, presigned PUT), `confirm` (HEAD check of size and type, saves `logoKey`, deletes the old object), `getUrl` action (signed GET for the brand itself, or for a creator who has an order with that brand).
- `BrandProfileForm.tsx`: logo picker with preview and "Remove".
- `CreatorOrderView.tsx`: the brand's logo next to its name, or the initials when there is none.
- tech-stack.md sections 4, 5 and 6: add the limit, the field, the key and who gets the URL.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/brandLogo.ts (new), convex/brandLogo.test.ts (new), components/brand/BrandProfileForm.tsx, components/creator/CreatorOrderView.tsx, docs/v2/tech-stack.md, docs/v2/STATUS.md

**Data:** `brandProfiles.logoKey?`
**Config:** `PROFILE_IMAGE_MAX_BYTES` (added)
**Allowed new dependencies:** none
**Manual steps:** none (the bucket's CORS already allows image PUTs from 5.4; stop if an upload is blocked).
**Stop and ask if:** the logo should show anywhere else (campaign cards, directory); the R2 CORS blocks the upload.

**Acceptance:**
- convex-test: a 2 MB file is rejected on confirm; a creator calling `createUpload` is rejected; `getUrl` refuses a creator with no order from that brand.
- In the browser: upload, reload, the logo shows on the form and on the creator's order page; "Remove" brings back the initials.
- Usable at 360px; 44px tap targets. `npm run typecheck`, `npm run lint` and `npm test` pass.

**STATUS line:** `BP.7 Brand logo — private R2 logo with presigned upload and role-checked signed URL, shown on the brand form and creator order page`

**Out of scope:** cropping or resizing, a public brand page.

## BP.8 Creator photo: upload

**Goal:** a creator uploads, replaces and removes a profile photo, and sees it on their own profile form.

**Reads:** tech-stack.md sections 5 and 6, convex/lib/r2.ts, convex/brandLogo.ts (from BP.7) as the pattern.

**Build:**
- Schema: `creatorProfiles.photoKey?`. Key: `creators/<userId>/photo/<uuid>.<ext>`.
- `convex/creatorPhoto.ts`: `createUpload` (creator only, presigned PUT), `confirm` (HEAD check against `PROFILE_IMAGE_MAX_BYTES` and `PROOF_CONTENT_TYPES`, saves `photoKey`, deletes the old object), `remove`, and `getUrls` action: takes up to the directory page size of profile IDs, returns `{ profileId, url }` for each one the caller may see (any caller for an approved creator; the creator for itself; admins for all). `Public:` doc comment; never returns keys or user IDs.
- `components/ui/Avatar.tsx` (new): an image when a URL is given, otherwise initials from the name; round; sizes `sm` 40px and `lg` 96px; `alt` is the name.
- `CreatorProfileForm.tsx`: "Profile photo" with preview, "Change" and "Remove", and the note "Shown on your public page once you are approved."
- tech-stack.md sections 5 and 6: the field, the key, and who gets the URL.

**Files:** convex/schema.ts, convex/creatorPhoto.ts (new), convex/creatorPhoto.test.ts (new), components/ui/Avatar.tsx (new), components/creator/CreatorProfileForm.tsx, docs/v2/tech-stack.md, docs/v2/STATUS.md

**Data:** `creatorProfiles.photoKey?`. **Config:** `PROFILE_IMAGE_MAX_BYTES` (from BP.7). **Allowed new dependencies:** none. **Manual steps:** none.
**Stop and ask if:** BP.7 is not done (it adds the limit and the pattern); the R2 CORS blocks the upload.

**Acceptance:**
- convex-test: a 2 MB file is rejected on confirm; a brand calling `createUpload` is rejected; `getUrls` returns no URL for an unapproved creator to a signed-out caller, and returns one to that creator.
- In the browser: upload, reload, the photo shows on the form; "Remove" brings back the initials.
- Usable at 360px; tap targets at least 44px. `npm run typecheck`, `npm run lint` and `npm test` pass.

**STATUS line:** `BP.8 Creator photo: upload — private R2 photo, role-checked getUrls, Avatar component, photo on the creator form`

**Out of scope:** cropping, showing the photo anywhere else (BP.9).

## BP.9 Creator photo: show it everywhere

**Goal:** the creator's photo (or initials) shows wherever a creator appears.

**Reads:** components/ui/Avatar.tsx and the `getUrls` part of convex/creatorPhoto.ts (from BP.8).

**Build:**
- Directory cards (`app/creators/page.tsx`) and landing cards (`components/landing/CreatorCards.tsx`): one `getUrls` call per page of cards, `Avatar` size `sm` beside the name.
- Public creator page (`app/creators/[profileId]/page.tsx`): `Avatar` size `lg` at the top.
- Applicant and invite cards (`CampaignApplicants.tsx`), the brand order page (`BrandOrderView.tsx`) and the admin review list (`CreatorReviewList.tsx`): `Avatar` size `sm` beside the name.
- Pages stay usable while URLs load (initials first, image swaps in) and when a URL expires (fall back to initials on image error).

**Files:** app/creators/page.tsx, app/creators/[profileId]/page.tsx, components/landing/CreatorCards.tsx, components/brand/CampaignApplicants.tsx, components/brand/BrandOrderView.tsx, components/admin/CreatorReviewList.tsx, docs/v2/STATUS.md

**Data:** none. **Config:** none. **Allowed new dependencies:** none. **Manual steps:** none.
**Stop and ask if:** a page is a server component and calling the action there would need a new pattern; a list query does not return the profile ID needed for `getUrls`.

**Acceptance:**
- In the browser: a creator with a photo shows it on the directory card, landing card, public page, applicant card, brand order page and admin review; a creator without one shows initials; signed out, an unapproved creator's photo never loads.
- Usable at 360px with no horizontal scroll. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `BP.9 Creator photo: show it everywhere — Avatar on directory, landing, public page, applicant, brand order and admin review cards`

**Out of scope:** a photo review queue, brand logos on these pages.
