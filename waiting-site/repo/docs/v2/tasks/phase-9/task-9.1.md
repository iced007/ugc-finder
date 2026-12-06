## 9.1 Meta app setup and API checks (manual)

**Goal:** a Meta app exists in Development mode with both login products and tester accounts, and every row of the verification checklist in social-integration.md section 17 has a recorded result, so later tasks build only on confirmed behavior.

**Depends on:** 9.0. Can run alongside 9.2 to 9.5; must be done before 9.6.

**Reads:** task-9.0.md (phase decisions); social-integration.md sections 3 to 9 and 17

**Build (the owner does the Meta steps; the agent only records results):**
- Owner, in the Meta App Dashboard:
  - Create one app of type **Business** in Development mode.
  - Add the **Instagram** product (API setup with Instagram business login). Note the Instagram App ID and secret.
  - Add **Facebook Login for Business**. Create a configuration with the user access token type and the permissions `pages_show_list`, `pages_read_engagement`, `read_insights`. Note the configuration ID.
  - Register the redirect URIs `<SITE_URL>/api/social/instagram/callback` and `<SITE_URL>/api/social/facebook/callback` for each `SITE_URL` used (dev and Netlify).
  - Add tester accounts: an Instagram Creator account, an Instagram Business account, and a Facebook user who is admin of a Page (ideally one Page with 100 or more likes and one with fewer).
- Owner: run the calls for V1 to V19 in the Graph API Explorer or with `curl` from their own terminal, using tester tokens. Tokens stay in the owner's terminal; never paste them into a chat, a file or a commit.
- Agent: write each result the owner reports into section 17 (Confirmed, Not available or Different, plus a one-line note). If a result contradicts section 3 to 9, also fix that line and its label. If it changes a later spec (for example V6 says Reels cannot be told apart, or V14 says posts do not work), add one line to the affected spec's **Build**, starting "From 9.1:".
- Owner: set the Convex env vars on the dev deployment (`npx convex env set`): `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `META_APP_ID`, `META_APP_SECRET`, `META_LOGIN_CONFIG_ID`, `SOCIAL_TOKEN_KEY` (`openssl rand -base64 32`).

**Files:** docs/v2/social-integration.md, docs/v2/tasks/phase-9/task-9.N.md (only lines starting "From 9.1:"), docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** all of the Meta Dashboard work, the test calls and the env vars above. The agent never creates the app, never signs in to Meta and never handles a token, secret or password.
**Stop and ask if:** Business Login for Instagram or Facebook Login for Business cannot be added to a Business app; a tester cannot authorize in Development mode; V5, V7 or V13 come back Not available (the core metrics depend on them)

**Acceptance:**
- Section 17 has a result in every row, and no row holds a token, secret, app-scoped ID or personal data (`grep -nE "EAA|IGQ|IGAA" docs/v2/social-integration.md` finds nothing).
- Every **[Unverified]** label in sections 3 to 9 that a V row covers is now **[Confirmed]** or rewritten.
- The owner confirms the six names are set on dev. The agent does not run `npx convex env list` or `env get`, because they print values.

**STATUS line:** `9.1 Meta app setup and API checks — Development-mode Meta app with Instagram Login and Facebook Login for Business, testers, checklist V1–V19 recorded`
**Out of scope:** App Review, Business Verification, switching to Live mode (9.13), any code.
