## 11.3 Expo app scaffold with Convex

**Goal:** `apps/mobile` is an Expo Router app that opens in the iOS Simulator, uses JORA's colours and type, and reads one public Convex query.

**Depends on:** 11.1

**Reads:** task-11.0.md (phase decisions); brand.md sections "Colour", "Typography", "Shape, spacing and depth" and "App layout"; tech-stack.md section 2; root package.json; .gitignore; https://docs.expo.dev/guides/monorepos/; https://docs.convex.dev/quickstart/react-native

**Build:**
- Run `npx create-expo-app@latest apps/mobile --template default` (Expo Router, TypeScript). Then delete the template's example screens and assets with `git rm` (the files are new, so this is allowed).
- Check that `@clerk/expo` supports the installed Expo SDK (`npm view @clerk/expo peerDependencies`). If it does not, pin the newest SDK it supports.
- `apps/mobile/package.json`:
  - name `@jora/mobile`, and `"@jora/backend": "*"`;
  - `convex` at the same version as `packages/backend`;
  - scripts `start`, `ios`, `typecheck` (`tsc --noEmit`) and `lint` (`expo lint`).
- `apps/mobile/tsconfig.json`: `strict: true`. Remove any `metro.config.js` that the SDK does not need for monorepos, and keep one only if the Expo monorepo guide says so.
- `apps/mobile/app.json`: name "JORA", slug `jora`, scheme `jora`, iOS only (`platforms: ["ios"]`), portrait, `userInterfaceStyle: "light"`. The bundle identifier is set in 11.10.
- `apps/mobile/lib/theme.ts`: colour, type-size, spacing and radius tokens copied from brand.md. Load the brand fonts with `expo-font` if brand.md names font files in `apps/web/app/fonts`; copy those files into `apps/mobile/assets/fonts`.
- `apps/mobile/lib/convex.ts`: a `ConvexReactClient` from `EXPO_PUBLIC_CONVEX_URL`. `app/_layout.tsx` wraps the app in `ConvexProvider` (11.4 swaps it for the Clerk one).
- `app/index.tsx`: the JORA wordmark and the count of approved creators from an existing `Public:` query in `convex/creators.ts`, with a loading state.
- `apps/mobile/.env.example`: `EXPO_PUBLIC_CONVEX_URL`. `.gitignore`: add `.expo/`, `ios/`, `android/`, `*.p8`, `*.mobileprovision`.

**Files:** apps/mobile/ (new: package.json, app.json, tsconfig.json, app/_layout.tsx, app/index.tsx, lib/theme.ts, lib/convex.ts, .env.example, assets/fonts/*), .gitignore, package-lock.json (by npm only), docs/v2/STATUS.md
**Data:** reads only · **Config:** none
**Allowed new dependencies:** what `create-expo-app` installs, plus `expo-font` if it is not already installed
**Manual steps:** the user copies the Convex URL into `apps/mobile/.env.local` as `EXPO_PUBLIC_CONVEX_URL`. Xcode and an iOS Simulator are installed.
**Stop and ask if:** `convex/creators.ts` has no `Public:` query that fits; the Expo template needs a different version of React than `apps/web` and npm cannot install both.

**Acceptance:**
- `npm run ios -w @jora/mobile` opens the app in the iOS Simulator, and it shows the wordmark and a creator count that matches the website.
- `npm run typecheck -w @jora/mobile`, `npm run lint -w @jora/mobile` and `npx expo-doctor` pass. The checks in `apps/web` still pass.

**STATUS line:** `11.3 Expo app scaffold — apps/mobile with Expo Router, brand tokens and a live Convex query`
**Out of scope:** sign-in (11.4), app icon and bundle id (11.10), Android, NativeWind or any UI kit.
