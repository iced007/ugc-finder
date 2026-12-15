## 11.8 Order work: receipt, draft and post link

**Goal:** from the order page a creator confirms the product arrived, uploads the draft video and any revisions, and submits the post link with proof screenshots, so a direct-hire order can be completed without the website.

**Depends on:** 11.6 (`lib/upload.ts`) and 11.7

**Reads:** task-11.0.md (phase decisions); tech-stack.md sections 6 and 7 (read only); convex/shipments.ts (`getForOrder`, `confirmReceived`, `reportNotReceived`), convex/deliveries.ts (`listForOrder`), convex/deliveryActions.ts, convex/posts.ts (`getForOrder`, `createProofUploadUrl`, `submitPost`, `getProofUrl`) (all read only); convex/lib/config.ts (`DELIVERY_MAX_BYTES`, `PROOF_CONTENT_TYPES`, `PROOF_MAX_BYTES`); apps/web/components/creator/CreatorOrderView.tsx (model for which step shows when; do not edit)

**Build:**
- `components/order/ShippingStep.tsx`: the courier, the tracking number with a link that opens the courier's page, the stage, and "I got it" (`confirmReceived`) or "Not received" (`reportNotReceived` with a reason). Shown only for product types that ship.
- `components/order/DraftStep.tsx`:
  - The draft list from `listForOrder`, with the brand's change requests shown as text.
  - Upload or replace a draft with `deliveryActions.createUploadUrl`, then `lib/upload.ts` with progress, then `confirmUpload`, under `DELIVERY_MAX_BYTES`. Play a draft with `getPlaybackUrl`.
- `components/order/PostStep.tsx`: after the draft is approved, a post link field (URL keyboard) and up to the configured number of screenshots from Photos, each uploaded with `createProofUploadUrl`. Then `submitPost`. Show the submitted link and screenshots.
- `app/(creator)/orders/[orderId].tsx`: replace the 11.7 placeholders with these steps, in the same order and on the same conditions as the web.

**Files:** apps/mobile/app/(creator)/orders/[orderId].tsx, apps/mobile/components/order/ShippingStep.tsx, apps/mobile/components/order/DraftStep.tsx, apps/mobile/components/order/PostStep.tsx, apps/mobile/lib/validation/postLink.ts, docs/v2/STATUS.md
**Data:** none (existing functions only) · **Config:** `DELIVERY_MAX_BYTES`, `PROOF_CONTENT_TYPES`, `PROOF_MAX_BYTES`, and the proof count limit
**Allowed new dependencies:** none
**Manual steps:** the user drives the brand side on the website (ships, approves or asks for changes) and signs in as the creator in the Simulator
**Stop and ask if:** a step on the web order page is not covered here (for example `submitInsights` or `reportRemoval`). List it and ask; do not build it.

**Acceptance:**
- One direct-hire order done end to end with the app on the creator side: receipt confirmed, a draft uploaded, a change request answered with a second draft, approval seen, and the post link and two screenshots submitted. The website shows each step.
- A post link that is not https, or not from an allowed platform, shows an inline error.
- A draft over `DELIVERY_MAX_BYTES` is refused before upload.
- Mobile checks from task-11.0.md pass.

**STATUS line:** `11.8 Order work in the app — receipt, draft uploads and revisions, post link with proof screenshots`
**Out of scope:** disputes, messages, the campaign post picker (Phase 10, web only for now).
