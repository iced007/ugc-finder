## 9.11 Self-reported labels

**Goal:** numbers creators type in themselves are labeled **Self-reported** everywhere they appear, are never styled like Verified numbers, and are hidden publicly for a platform that has a Verified account shown, so brands never see two follower counts for one platform.

**Depends on:** 9.10

**Reads:** task-9.0.md (phase decisions); social-integration.md section 15; section 18 (the D9 and D10 answers); app/creators/[profileId]/page.tsx; components/creator/CreatorProfileForm.tsx (only the social accounts part; find it with `grep -n "socialAccounts" components/creator/CreatorProfileForm.tsx`); app/creators/page.tsx (only the lines that show `followerCount` or `avgViews`)

**Build:**
- `app/creators/[profileId]/page.tsx`:
  - Each row in the existing social accounts list gets a "Self-reported" label (plain text, `ink-soft`, no badge or icon).
  - The line reads "<n> followers · <n> average views (self-reported)".
  - Rows whose `platform` matches an entry in `verifiedAccounts` are not rendered.
  - If every row is hidden that way, there is no empty-state line.
  - "No social accounts yet." shows only when there are no rows and no `verifiedAccounts`.
- `components/creator/CreatorProfileForm.tsx`: above the social accounts fields, one line:
  - "These numbers are shown as Self-reported. Connect Instagram or a Facebook Page on the Social page to show Verified numbers."
  - "Social page" links to `/creator/social`.
- `app/creators/page.tsx`: wherever a directory card shows `followerCount` or `avgViews`, add "(self-reported)". The filter logic is not changed (D10).

**Files:** app/creators/[profileId]/page.tsx, components/creator/CreatorProfileForm.tsx, app/creators/page.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** the directory card lives in a file other than `app/creators/page.tsx`; D9 or D10 differ from the recommendation (screenshot checks or verified filters are new tasks)

**Acceptance:**
- In the browser:
  - A creator with a self-reported Instagram row and a shown Verified Instagram connection: the public page shows only the Verified block for Instagram, and still shows a self-reported TikTok row with the "(self-reported)" label.
  - Turning "Show on my profile" off brings the self-reported Instagram row back.
  - The profile form shows the line with a working link.
  - Directory cards show "(self-reported)".
- Usable at 360px with no horizontal scroll. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `9.11 Self-reported labels — self-reported rows labeled on profile, form and directory; hidden publicly when a Verified account for the platform is shown`
**Out of scope:** screenshot proof and admin checks (later task, D9), directory filters on verified numbers (D10), changing `creatorProfiles.socialAccounts`.
