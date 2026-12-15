# Phase 11: iOS app for creators

Goal of the phase: creators use JORA in a native iOS app built with Expo. It runs next to the website on the same Convex backend and the same Clerk users. See [roadmap](../../roadmap.md#phase-11-ios-app-for-creators-l).

Decisions behind this phase (read once; each spec repeats what it needs):

- **Owner decisions (2026-12-15).**
  - The app is added next to the website. It does not replace it. Landing, SEO, brands and admin stay on the web.
  - Monorepo inside `repo/`: `apps/web` (the Next.js app), `apps/mobile` (Expo), `packages/backend` (`convex/` and its tests). npm workspaces, no Turborepo.
  - The first version covers creators only. A brand or admin who signs in sees one screen: "JORA for brands is on the web" with a link to jora.bd.
  - No payments in the app. bKash comes later, in its own spec.
- **One backend.** The app calls the existing public Convex functions with the same role checks. This phase changes no Convex function, schema or config value. If a screen seems to need a backend change, stop and ask; it gets its own spec.
- **Stack for `apps/mobile`.**
  - Expo with Expo Router and TypeScript strict. Use the latest stable SDK that `@clerk/expo` supports (11.3 checks its peer range).
  - `@clerk/expo` with `expo-secure-store` for the token cache.
  - `convex/react` with `ConvexProviderWithClerk` from `convex/react-clerk`. The `convex` version matches `packages/backend`.
  - Video: `expo-image-picker` to pick, `expo-file-system` to upload with progress, `expo-video` to play.
  - Styling: React Native `StyleSheet` with tokens in `apps/mobile/lib/theme.ts`, taken from brand.md. No NativeWind and no UI kit.
  - Builds: EAS Build to TestFlight (11.10).
- **Imports.** The app imports the API types and plain constants from `@jora/backend` (`convex/_generated/api`, `convex/lib/config.ts`, `convex/lib/validation.ts`). It never imports from `apps/web`. Zod form schemas for the app go in `apps/mobile/lib/validation/`, built from the same constants, like the web pattern in tech-stack.md section 2.
- **The same app rules hold.**
  - The R2 bucket stays private. Videos go up and come down only through the signed URLs that the existing Convex actions return.
  - Money is integer taka, and every limit comes from `convex/lib/config.ts`.
  - The only token on the phone is Clerk's session, kept in the secure store. No social tokens.
- **Mobile UI rules.**
  - Follow Apple's Human Interface Guidelines with JORA's colours and type from brand.md.
  - Tap targets are at least 44pt. Text scales with Dynamic Type. The app works on an iPhone SE screen (375pt wide).
  - Slow connections: show a loading state, never a blank screen, and disable a button while its call runs.
- **Checks for app tasks.** Run `npm run typecheck -w @jora/mobile`, `npm run lint -w @jora/mobile` and `npx expo-doctor` in `apps/mobile`. Then check each Acceptance item in the iOS Simulator. Sign-in is done by the user, never by the agent.
- **Order.** 11.0, then 11.1 and 11.2 (11.2b runs on the `waiting` branch after main is merged into it), then 11.3 and 11.4, then 11.5 to 11.9 in any order, then 11.10 and 11.11 (Sign in with Apple, which App Store review needs).
- **Not in this phase:** brand and admin screens, payments, campaign browsing and applications, connecting Facebook or Instagram, push notifications, Android, offline mode, and any Convex change.

## 11.0 Docs and rules for the iOS app

**Goal:** the docs allow a native iOS app and describe the monorepo, so later tasks are not blocked by the "web-first, no native apps" rules.

**Depends on:** none

**Reads:** this file's decisions; AGENTS.md ("Fixed stack", "Token and scope discipline", "Scope of changes"); mission.md ("Non-goals"); tech-stack.md sections 1 and 2

**Build:**
- mission.md, Non-goals: replace the "Native mobile apps" line with "Android apps, and brand or admin screens in the iOS app. The iOS app (Phase 11) is for creators; the website stays the main product."
- tech-stack.md section 1:
  - Add a row: "Mobile | Expo + Expo Router, `@clerk/expo`, `convex/react-clerk` | planned (Phase 11) | iOS only, creators only. Lives in `apps/mobile`."
  - Remove "native apps (a PWA is the next step if needed)" from "Not included on purpose".
- tech-stack.md section 2: add a **planned (11.1)** list of the layout: `apps/web`, `apps/mobile`, `packages/backend/convex`; package names `@jora/web`, `@jora/mobile` and `@jora/backend`; root scripts run every workspace.
- AGENTS.md and `../CLAUDE.md` (the same text, keep them identical):
  - Fixed stack: add "The iOS app uses Expo (Phase 11, `docs/v2/tasks/phase-11/`)."
  - Token and scope discipline: add `.expo`, `ios/`, `android/` and `apps/*/node_modules` to the never-read list. Add "In task 11.1 a `git mv` of a whole folder counts as one file."

**Files:** AGENTS.md, ../CLAUDE.md, docs/v2/mission.md, docs/v2/tech-stack.md, docs/v2/STATUS.md
**Data:** none · **Config:** none · **Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** AGENTS.md and ../CLAUDE.md differ before you start

**Acceptance:**
- `diff AGENTS.md ../CLAUDE.md` prints nothing.
- `grep -n "Expo" AGENTS.md docs/v2/tech-stack.md` shows the new lines. `grep -n "Native mobile" docs/v2/mission.md` shows nothing.

**STATUS line:** `11.0 Docs and rules for the iOS app — mission, tech-stack and agent rules allow the Expo app and the monorepo`
**Out of scope:** moving any file (11.1), code.
