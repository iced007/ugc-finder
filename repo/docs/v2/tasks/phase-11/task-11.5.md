## 11.5 Creator home and profile

**Goal:** the Home tab shows the creator's profile status and next steps, and the creator can view and edit their profile in the app.

**Depends on:** 11.4

**Reads:** task-11.0.md (phase decisions); tech-stack.md section 5 (`creatorProfiles`); convex/creatorProfiles.ts (`getMine`, `upsertMine`), convex/users.ts (`profileStatus`), convex/dashboard.ts and convex/creatorPhoto.ts (read only); convex/lib/creatorProfile.ts, convex/lib/validation.ts and convex/lib/config.ts; apps/web/components/creator/CreatorProfileForm.tsx and apps/web/app/creator/page.tsx (models for fields, errors and order; do not edit)

**Build:**
- `app/(creator)/index.tsx` (Home):
  - The greeting and approval status (pending or approved), with the same wording as the web dashboard.
  - The creator dashboard numbers from `convex/dashboard.ts`.
  - A "Finish your profile" card that lists the fields `profileStatus` says are missing, and links to the profile screen.
  - The Sign out row from 11.4.
- `app/(creator)/profile.tsx`, opened from Home:
  - The same fields as the web form, in the same order, with native inputs: a picker for category, a numeric keypad for price in taka, and a URL keyboard for links.
  - `lib/validation/creatorProfile.ts`: a Zod schema built from the constants in `convex/lib/`.
  - Errors are shown inline. Save is disabled while it runs, and a short "Saved" message follows.
- Profile photo: show it with `creatorPhoto.getUrls`. Change it with `expo-image-picker` (square crop) and upload it through `createUpload` and `confirm`, the same as the web, sending every header that the web upload sends.

**Files:** apps/mobile/app/(creator)/index.tsx, apps/mobile/app/(creator)/profile.tsx, apps/mobile/lib/validation/creatorProfile.ts, apps/mobile/components/ProfilePhoto.tsx, apps/mobile/components/Field.tsx, docs/v2/STATUS.md (plus package.json/lockfile for the new dependency)
**Data:** none (existing functions only) · **Config:** profile limits and `PROFILE_IMAGE_MAX_BYTES`, read from convex/lib/config.ts
**Allowed new dependencies:** `expo-image-picker`
**Manual steps:** the user signs in as a creator in the Simulator
**Stop and ask if:** a web profile field cannot be edited the same way on iOS, such as one that needs Facebook connect (show it read-only with "Edit on jora.bd" and ask before building more)

**Acceptance:**
- A new creator sees the missing fields on Home. After they fill the profile, the card goes away and the website shows the same values.
- A price with decimals or under the minimum shows an inline error and is not saved.
- A new profile photo shows in the app and on the website.
- Usable on an iPhone SE in the Simulator; text grows with Dynamic Type at the largest standard size with no clipped buttons. Mobile checks from task-11.0.md pass.

**STATUS line:** `11.5 Creator home and profile — dashboard numbers, missing-field card, native profile form and photo upload`
**Out of scope:** connecting Facebook or Instagram, deleting the account, editing the username.
