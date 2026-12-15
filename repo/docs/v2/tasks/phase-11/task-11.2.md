## 11.2 Deploy files after the move

**Goal:** Netlify, Vercel and the cPanel start file build and run the website from `apps/web`, and deploy Convex from `packages/backend`.

**Depends on:** 11.1

**Reads:** task-11.0.md (phase decisions); netlify.toml; vercel.json; apps/web/server.js; apps/web/next.config.ts; https://docs.convex.dev/production/hosting/netlify (the `--cmd` and `--cmd-url-env-var-name` options)

**Build:**
- `netlify.toml`: the git root is the folder above `repo/`, so Netlify's base directory is `repo` (a dashboard setting; leave it). The build command runs `npx convex deploy` from `packages/backend`, with `--cmd 'npm run build -w @jora/web'` and `--cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL`. Set `publish` to `apps/web/.next`.
- `vercel.json`: the same build command. Vercel's root directory is a dashboard setting, not a file setting. Name it in the final reply as a manual step.
- `apps/web/server.js`: still starts Next from its own folder. Add one comment saying that the cPanel build copies the standalone output from `apps/web/.next/standalone/apps/web/`.
- `docs/v2/tech-stack.md` section 1, Hosting row: name the new build command.

**Files:** netlify.toml, vercel.json, apps/web/server.js, docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none for the files. A real deploy is up to the user.
**Stop and ask if:** the Convex deploy command needs a flag that the Convex docs page above does not show; Netlify or Vercel settings must change in a dashboard rather than in the file.

**Acceptance:**
- In `packages/backend`, `npx convex deploy --dry-run --cmd 'npm run build -w @jora/web' --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL` builds the site with no errors. If `--dry-run` is not supported, run only `npm run build -w @jora/web`. This is the one full build this phase allows.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `11.2 Deploy files after the move — Netlify, Vercel and server.js build apps/web and deploy packages/backend`
**Out of scope:** the cPanel GitHub workflow (it lives on `waiting`; 11.2b), real deploys, changing hosts.

## 11.2b cPanel workflow on the waiting branch

**Goal:** after main is merged into `waiting`, the GitHub workflow builds `apps/web` and still publishes the waiting site to the `deploy` branch.

**Depends on:** 11.2, and the user has merged main into `waiting` (see the memory note: keep `branches: [waiting]`, and take main's app code)

**Reads:** task-11.0.md (phase decisions); `.github/workflows/build-cpanel.yml` and `.cpanel.yml` on the `waiting` branch; apps/web/server.js

**Build:**
- `build-cpanel.yml`:
  - `npm ci` runs in `repo`.
  - The build runs `npm run build -w @jora/web`.
  - `cache-dependency-path` stays `repo/package-lock.json`.
  - The copy step takes `repo/apps/web/.next/standalone/` (the monorepo standalone layout), plus `repo/apps/web/.next/static` and `repo/apps/web/public`. It puts `server.js` where the old layout had it.
- `.cpanel.yml`: changes only if the paths in the `deploy` branch change. Keep the same top-level layout, so cPanel needs no new settings.

**Files:** .github/workflows/build-cpanel.yml, .cpanel.yml (only if needed), repo/docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** the user switches to `waiting` and tells the agent it may work there. After the push, the user runs cPanel "Update from Remote" and "Deploy HEAD Commit".
**Stop and ask if:** the `deploy` branch layout must change; main's push trigger would come back (it stays off until full launch).

**Acceptance:**
- The workflow run on GitHub is green (`gh run list --workflow build-cpanel.yml --limit 1`).
- After the user deploys, https://jora.bd shows the waiting page.

**STATUS line:** `11.2b cPanel workflow on waiting — builds apps/web, same deploy branch layout`
**Out of scope:** changes to main, Convex deploys.
