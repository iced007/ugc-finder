# 7.8 Terms and license text (lawyer review)

Decisions: task-7.1.md. The agent writes a draft only. Every page with it says "Draft, not yet reviewed by a lawyer" until the owner supplies reviewed text. No wording may claim legal approval.

## 7.8a Terms and license text

**Goal:** the draft terms are readable at `/terms` and summarized where brands pay and creators accept.

**Reads:** task-7.1.md decisions; tech-stack.md sections 6 (Who can access what), 7 (Money rules) and 9; brand.md (Voice, Payments are simulated); components/landing/Footer.tsx, and the pay and accept sections of components/brand/BrandOrderView.tsx and components/creator/CreatorOrderView.tsx

**Build:**
- `convex/lib/config.ts`: add `TERMS_VERSION`.
- `lib/terms.ts`: the draft text in plain English, with numbers taken from `convex/lib/config.ts`. Sections: what JORA does; simulated payments; order steps and refunds (section 9); products, shipping and lost items; paid-partnership labels; content license; disputes; contact (left as a marked blank). Also `licenseSummary(orderType)`: `post_on_page`, the post stays on the creator's page and the brand gets no file; `deliver_to_brand`, the brand may use the file in its own ads; `both`, both.
- `app/terms/page.tsx`: public, shows the version and the draft line.
- `components/landing/Footer.tsx`: a "Terms" link. The pay and accept sections show `licenseSummary` and a link to `/terms` that opens in a new tab.

**Files:** convex/lib/config.ts, lib/terms.ts, app/terms/page.tsx, components/landing/Footer.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** adds `TERMS_VERSION`
**Allowed new dependencies:** none
**Manual steps:** the owner sends the draft to a lawyer. Reviewed text is a later change to `lib/terms.ts` with a new `TERMS_VERSION`
**Stop and ask if:** the draft needs a legal fact, a company name or an address the docs do not give, or a license length (the docs set none)

**Acceptance:**
- `/terms` opens signed out, from the footer, with the draft line and version.
- Each order type shows its own license line on both order pages.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.8a Terms and license text — draft /terms page, footer link, license summary at pay and accept (lawyer review pending)`

**Out of scope:** recording agreement (7.8b), the privacy page (9.12), Bangla terms.

## 7.8b Record agreement to the terms

**Goal:** a brand must agree to the current terms to pay, a creator to accept, and the order stores the version each agreed to.

**Reads:** task-7.1.md decisions; tech-stack.md section 5 (Phase 7 fields); convex/schema.ts, convex/orders.ts (`pay`, `accept`), components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, and the `pay` and `accept` calls in the three test files below

**Build:**
- `convex/schema.ts`: `orders.brandTermsVersion?`, `creatorTermsVersion?`.
- `convex/orders.ts`: `pay` and `accept` require `termsVersion: v.string()`, which must equal `TERMS_VERSION` ("The terms changed. Reload the page and read them."). They patch the version in the same mutation.
- Both views: a checkbox "I agree to the terms and license" that must be ticked before Pay or Accept is enabled.
- The three test files pass `TERMS_VERSION` in every `pay` and `accept` call; `orders.test.ts` adds the new cases. Other tests keep their meaning.

**Files:** convex/schema.ts, convex/orders.ts, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, convex/orders.test.ts, convex/shipments.test.ts, convex/orderTimers.test.ts, docs/v2/STATUS.md
**Data:** `orders.brandTermsVersion?`, `creatorTermsVersion?` (new)
**Config:** uses `TERMS_VERSION`
**Allowed new dependencies:** none
**Manual steps:** the user signs in as a brand and a creator
**Stop and ask if:** another caller of `pay` or `accept` exists (check with grep)

**Acceptance:**
- convex-test: paying or accepting with an old version is rejected and changes nothing; the current version is stored on the order.
- In the browser: the buttons stay disabled until the box is ticked. Declining needs no box.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.8b Record agreement to the terms — required checkbox, TERMS_VERSION checked and stored on pay and accept`

**Out of scope:** asking again on old orders, agreement at sign-up.
