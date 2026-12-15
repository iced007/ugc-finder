## 11.1 Monorepo: move the web app and the backend into workspaces

**Goal:** `repo/` is an npm workspace with `apps/web` and `packages/backend`. The website and Convex work exactly as before, from their new folders.

**Depends on:** 11.0

**Reads:** task-11.0.md (phase decisions); tech-stack.md section 2; package.json; tsconfig.json; convex/tsconfig.json; next.config.ts; vitest.config.ts; eslint.config.mjs; .gitignore; .env.example

**Build:**
- Moves, all with `git mv` so git keeps the history:
  - To `apps/web/`: `app`, `components`, `lib`, `public`, `proxy.ts`, `next.config.ts`, `next-env.d.ts`, `eslint.config.mjs`, `tsconfig.json`, `server.js`.
  - To `packages/backend/`: `convex`, `vitest.config.ts`.
  - These stay at the root: `docs`, `AGENTS.md`, `netlify.toml`, `vercel.json` (11.2 edits them), `prettier.config.mjs`, `.prettierignore`.
- Root `package.json`: `"workspaces": ["apps/*", "packages/*"]`. It keeps only prettier and its Tailwind plugin. Scripts: `dev` runs `@jora/web`; `typecheck`, `lint` and `test` run in every workspace with `--workspaces --if-present`; `format` stays.
- `apps/web/package.json` (`@jora/web`): the Next, React, Clerk, Zod, Tailwind and ESLint dependencies, plus `convex` and `"@jora/backend": "*"`. Scripts as before.
- `packages/backend/package.json` (`@jora/backend`): `convex`, `aws4fetch`, `svix`, plus `vitest`, `convex-test`, `@edge-runtime/vm`, `typescript`, `eslint` and `typescript-eslint` as devDependencies. Scripts: `dev` (`convex dev`), `typecheck` (`tsc --noEmit -p convex`), `lint`, `test`. Add a small `eslint.config.mjs` for `convex/`.
- `apps/web/tsconfig.json`: keep `"@/*": ["./*"]` and add `"@/convex/*": ["../../packages/backend/convex/*"]`, so no import in the web app changes.
- `apps/web/next.config.ts`: set `turbopack.root` and `outputFileTracingRoot` to the `repo/` folder, so Next can build files outside `apps/web`.
- `.gitignore`: drop the leading `/` from `node_modules`, `.next` and `out`, so they are ignored in every workspace. Add `.env*.local` if it is missing.
- `.env.example`: split it. `packages/backend/.env.example` holds the Convex and server keys, and `apps/web/.env.example` holds the `NEXT_PUBLIC_` keys. Delete the root copy with `git rm`.
- AGENTS.md and ../CLAUDE.md: under "Fixed stack", add "Paths in specs: `convex/…` means `packages/backend/convex/…`; `app/`, `components/` and `lib/` mean `apps/web/…`."
- Run `npm install` at `repo/` to rebuild the lockfile.

**Files:** the moves above, package.json, apps/web/package.json, apps/web/tsconfig.json, apps/web/next.config.ts, packages/backend/package.json, packages/backend/eslint.config.mjs, .gitignore, apps/web/.env.example, packages/backend/.env.example, AGENTS.md, ../CLAUDE.md, package-lock.json (by npm only), docs/v2/STATUS.md
**Data:** none · **Config:** none
**Allowed new dependencies:** `typescript-eslint` (backend devDependency, the version that `eslint-config-next` already installs). No new runtime packages.
**Manual steps:** the user tells the agent in the session that moving files is allowed. The user moves their `.env.local` values: `CONVEX_DEPLOYMENT` and server keys go to `packages/backend/.env.local`, and the `NEXT_PUBLIC_` values go to `apps/web/.env.local`. The agent never opens these files. Then run `npx convex dev` in `packages/backend`.
**Stop and ask if:** any file in `convex/` imports from `app/`, `components/` or `lib/` (check with grep); a moved file needs edits beyond the ones listed; Next refuses to compile files outside `apps/web`.

**Acceptance:**
- `git status --short | grep -c '^R'` counts the moves as renames, not as deletes and adds.
- `npm run typecheck`, `npm run lint` and `npm test` pass at `repo/`, with the same number of tests as before the move.
- `npx convex dev` in `packages/backend` pushes with no function or schema changes.
- `npm run dev` serves the landing page at http://localhost:3000, and a signed-in creator dashboard loads. The user does the sign-in.

**STATUS line:** `11.1 Monorepo — apps/web and packages/backend as npm workspaces, @/convex alias, split env examples`
**Out of scope:** `apps/mobile` (11.3), deploy files (11.2), renaming imports, Turborepo, shared UI packages.
