## 11.10 App identity and TestFlight build

**Goal:** the app has its icon, splash screen and bundle id, and an EAS build reaches TestFlight, so testers can install it on their iPhones.

**Depends on:** 11.4 (11.5 to 11.9 can land before or after)

**Reads:** task-11.0.md (phase decisions); brand.md sections "Logo" and "Colour"; apps/mobile/app.json; https://docs.expo.dev/build/setup/ and https://docs.expo.dev/submit/ios/

**Build:**
- `app.json`:
  - `ios.bundleIdentifier` is the value the owner confirms (suggested `bd.jora.app`). `ios.buildNumber` starts at "1", and `version` is "0.1.0".
  - Icon and splash from the logo pack, using the files the owner names in `JORA-logo-pack/` next to `repo/`. Copy them into `apps/mobile/assets/`.
  - `ios.config.usesNonExemptEncryption: false`.
- `apps/mobile/eas.json`: `development` (Simulator), `preview` (internal) and `production` profiles. `production` sets `autoIncrement`. Environment values come from EAS environment variables, never from the file.
- `apps/mobile/README.md` (short): how to run in the Simulator, how to build, and how to send to TestFlight.

**Files:** apps/mobile/app.json, apps/mobile/eas.json, apps/mobile/assets/icon.png, apps/mobile/assets/splash.png, apps/mobile/README.md, docs/v2/STATUS.md
**Data:** none · **Config:** none
**Allowed new dependencies:** `eas-cli` is run with `npx`, not installed. `expo-splash-screen` only if the SDK does not include it.
**Manual steps:** the user:
- has an Apple Developer Program membership;
- runs `npx eas login` and `npx eas init` (this links the project and writes `extra.eas.projectId`);
- adds `EXPO_PUBLIC_CONVEX_URL` and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` as EAS environment variables;
- updates the Clerk iOS native application with the final bundle id;
- runs `npx eas build -p ios --profile production` and `npx eas submit -p ios`, signing in to Apple themselves;
- adds testers in App Store Connect.
**Stop and ask if:** the owner has not confirmed the bundle id or the icon file; the build asks for credentials (the user handles every Apple sign-in).

**Acceptance:**
- `npx expo config --type public` shows the bundle id, version and icon.
- The user installs the TestFlight build on an iPhone, signs in as a creator, and opens all four tabs.
- Mobile checks from task-11.0.md pass.

**STATUS line:** `11.10 App identity and TestFlight — bundle id, icon and splash, EAS profiles, first TestFlight build`
**Out of scope:** App Store listing and screenshots, the public release, Android builds, over-the-air update channels.
