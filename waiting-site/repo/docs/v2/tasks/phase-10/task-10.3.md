## 10.3 Creator's preferred pay model

**Goal:** a creator states how they prefer to be paid on campaigns, and brands see it on the public profile and the directory cards.

**Depends on:** 10.0 (needs 10.1's `payModel` validator only for its literals; copy them if 10.1 is not done)

**Reads:** task-10.0.md (phase decisions); tech-stack.md section 5 (`creatorProfiles`, Phase 10 fields); convex/schema.ts; convex/creatorProfiles.ts; convex/creators.ts (`publicFields`); lib/validation/creatorProfile.ts; components/creator/CreatorProfileForm.tsx; app/creators/[profileId]/page.tsx; app/creators/page.tsx

**Build:**
- `convex/schema.ts`: `creatorProfiles.preferredPayModel` as an optional `v.union` of `fixed_bonus`, `pay_per_view`, `either`.
- `convex/creatorProfiles.ts`: `upsertMine` takes and saves it. `getMine` returns it, with a missing value as `either`.
- `convex/creators.ts`: `publicFields` adds `preferredPayModel`, with a missing value as `either`.
- `lib/validation/creatorProfile.ts` and `CreatorProfileForm.tsx`: a radio group "How do you prefer to be paid on campaigns?":
  - "Fixed price + bonus";
  - "Pay per view";
  - "Either" (the default).
- Public profile and directory cards: a small label "Prefers: Fixed price + bonus", "Prefers: Pay per view" or "Open to either".

**Files:** convex/schema.ts, convex/creatorProfiles.ts, convex/creatorProfiles.test.ts, convex/creators.ts, lib/validation/creatorProfile.ts, components/creator/CreatorProfileForm.tsx, app/creators/[profileId]/page.tsx, app/creators/page.tsx, docs/v2/STATUS.md
**Data:** `creatorProfiles.preferredPayModel?` (new, optional, so old rows stay valid)
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running; the user signs in as a creator for the browser check
**Stop and ask if:** the directory card lives in a file not listed here (add it to Files only after asking)

**Acceptance:**
- convex-test: `upsertMine` saves `pay_per_view` and `getMine` returns it. A profile saved before this task returns `either`. An unknown value is rejected by the validator.
- In the browser: the choice survives reload; the public profile shows the label.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `10.3 Creator's preferred pay model — creatorProfiles.preferredPayModel, profile form choice, label on the profile and directory`
**Out of scope:** filtering the directory by pay model, sorting by rank (10.12).
