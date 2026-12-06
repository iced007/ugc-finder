## 9.13 End-to-end check, security pass and App Review package

**Goal:** the whole phase is checked end to end with tester accounts, a security checklist is passed and recorded, and a ready-to-submit App Review package exists. Submitting it waits for Business Verification (decision D12).

**Depends on:** 9.2 to 9.12

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 4, 9, 10 ("Token storage"), 14, 16 and 18; docs/v2/STATUS.md (Phase 9 lines)

**Build:**
- Security pass. Run these checks and write each result in the new doc. Fix nothing here: a failure becomes a bug in `docs/v2/known-issues.md`.
  1. `grep -rn "cipher\|access_token\|SOCIAL_TOKEN_KEY\|APP_SECRET" app components lib` finds nothing.
  2. `grep -n "socialTokens" convex/*.ts` shows reads only inside `internal*` functions.
  3. Every `socialConnections` field returned by `listMine`, `getMine`, `getPublic` and `getForProfile` is in the allowed lists of 9.3, 9.8 and 9.10.
  4. No `console.log` or `console.error` in `convex/lib/meta.ts`, `convex/*Connect.ts`, `convex/*Sync.ts` or `app/api/social/` prints a URL, a body or a token.
  5. Callback routes ignore extra query params and never echo them into the page.
  6. `npm test` passes.
- End-to-end run (owner, tester accounts, Development mode), recorded as pass or fail with the date:
  - every edge case row in social-integration.md section 16 that can be produced with testers;
  - the full flow: connect, first sync, creator view, brand view, hide, Refresh now, disconnect, reconnect, Facebook Page picker, deletion callback from Meta's "Remove app".
- `docs/v2/social-app-review.md`:
  - One block per permission in section 4: the use-case text (what the creator does, what the brand sees, why the permission is needed), the screencast script step by step, and where in the app the reviewer sees it.
  - Reviewer instructions: a test brand login and a test creator login on the platform, created by the owner and given to Meta only in the submission form, never in the repo.
  - The App Dashboard settings to check: privacy URL, deletion URL, app icon, category, the Business Verification status, Data Use Checkup.
  - The D5 note about showing content as analytics (Developer Policies 6.2).
- `docs/v2/social-integration.md`: section 4 "Blocker" gets the date of this check and what is still blocked.

**Files:** docs/v2/social-app-review.md, docs/v2/social-integration.md, docs/v2/known-issues.md (only if a check fails), docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:**
- The owner runs the tester flows and the Meta "Remove app" step.
- The owner records the screencasts.
- The owner creates the reviewer accounts.
- The owner submits App Review only after Business Verification.
- The agent never signs in, never types credentials and never submits.
**Stop and ask if:** a security check fails in a way that needs a code change (that becomes a new bug-fix task); the owner wants to submit without Business Verification

**Acceptance:**
- `docs/v2/social-app-review.md` has a block for each of the six permissions in section 4, and no passwords, tokens or secrets.
- The security checklist shows six passes, or each failure is filed in known-issues.md.
- Every testable section 16 row has a recorded result.

**STATUS line:** `9.13 End-to-end check, security pass and App Review package — tester run of every flow, six-point security checklist, per-permission App Review text and screencast scripts`
**Out of scope:** switching the Meta app to Live mode, Business Verification itself, code fixes.
