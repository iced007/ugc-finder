## 11.11 Sign in with Apple

**Goal:** the sign-in and sign-up screens offer "Sign in with Apple", which App Store review requires because the app offers Google sign-in.

**Depends on:** 11.4 and 11.10 (needs the real bundle id)

**Reads:** task-11.0.md (phase decisions); apps/mobile/app/(auth)/sign-in.tsx and sign-up.tsx; apps/mobile/app/onboarding.tsx; Clerk's Expo guide for Sign in with Apple (find it from https://clerk.com/docs/expo/getting-started/quickstart); Apple's HIG page for Sign in with Apple buttons

**Build:**
- An Apple button at the top of both auth screens, using Apple's native button (`expo-apple-authentication`) with Clerk's Apple sign-in for Expo.
- `app.json`: `ios.usesAppleSignIn: true`.
- A new Apple user goes through the 11.4 onboarding (username, creator role). If Apple hides the email, the account still works, because the username is the handle.
- The web sign-in pages are unchanged. Apple sign-in on the website is a separate decision.

**Files:** apps/mobile/app/(auth)/sign-in.tsx, apps/mobile/app/(auth)/sign-up.tsx, apps/mobile/components/AppleButton.tsx, apps/mobile/app.json, docs/v2/STATUS.md (plus package.json/lockfile)
**Data:** none · **Config:** none
**Allowed new dependencies:** `expo-apple-authentication`
**Manual steps:** the user turns on the Sign in with Apple capability for the bundle id in the Apple Developer portal, and turns on Apple as a social connection in Clerk (native iOS). The user does the sign-in on a device or Simulator.
**Stop and ask if:** Clerk needs Apple keys (a `.p8` file). The user adds those in the Clerk dashboard; they never go in the repo.

**Acceptance:**
- On a TestFlight or development build, a new Apple account signs up, finishes onboarding as a creator, and shows in the Clerk dashboard. Signing in again lands on Home.
- The Apple button follows Apple's style rules (black, full width, same height as the other buttons).
- Mobile checks from task-11.0.md pass.

**STATUS line:** `11.11 Sign in with Apple — native Apple button with Clerk on both auth screens`
**Out of scope:** Apple sign-in on the website, linking an Apple login to an existing email account (Clerk's default behaviour applies).
