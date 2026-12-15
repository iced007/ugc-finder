## 11.4 Sign-in, onboarding and the creator gate

**Goal:** a person signs in with email and password or with Google, picks a username and becomes a creator if they are new, and lands on the creator tabs. Brands and admins see "JORA for brands is on the web".

**Depends on:** 11.3

**Reads:** task-11.0.md (phase decisions); tech-stack.md section 3; docs/v2/tasks/auth-clerk.md (the decisions at the top only); convex/users.ts (`me`, `profileStatus`, `isUsernameAvailable`, `setUsername`, `setRole`; read only); convex/lib/validation.ts (username rules); apps/web/app/onboarding/page.tsx (model for the order of steps; do not edit); https://clerk.com/docs/expo/getting-started/quickstart; https://docs.convex.dev/auth/clerk (React Native part)

**Build:**
- `app/_layout.tsx`: `ClerkProvider` (publishable key from `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, token cache from `expo-secure-store`) around `ConvexProviderWithClerk`.
- `app/(auth)/sign-in.tsx` and `app/(auth)/sign-up.tsx`: email and password, an email code check on sign-up, and "Continue with Google" through Clerk's SSO hook for Expo with the `jora://` redirect. Clerk's error text is shown under the field it belongs to.
- `app/onboarding.tsx`: if `users.me` has no username, pick one (checked live with `isUsernameAvailable`, Zod rules in `lib/validation/username.ts`). If there is no role, call `setRole` with `creator` after a line that says "This app is for creators. Brands sign up on jora.bd."
- `app/(creator)/_layout.tsx`: a tab bar with Home, Orders, Samples and Earnings (11.5 to 11.9 fill them; empty screens with titles for now). It redirects to sign-in when signed out and to onboarding when it is not finished.
- `app/web-only.tsx`: shown to `brand` and `admin`, with "JORA for brands is on the web", a button that opens jora.bd, and Sign out.
- A Sign out row on the Home tab.

**Files:** apps/mobile/app/_layout.tsx, apps/mobile/app/(auth)/sign-in.tsx, apps/mobile/app/(auth)/sign-up.tsx, apps/mobile/app/onboarding.tsx, apps/mobile/app/(creator)/_layout.tsx, apps/mobile/app/web-only.tsx, apps/mobile/lib/validation/username.ts, apps/mobile/.env.example, docs/v2/STATUS.md (plus empty tab screens and the package.json/lockfile entries for the new dependencies)
**Data:** none (existing functions only) · **Config:** username rules from convex/lib/validation.ts
**Allowed new dependencies:** `@clerk/expo`, `expo-secure-store`, `expo-web-browser`, `expo-auth-session` (only if Clerk's Expo SSO guide lists it), `zod` (same version as `apps/web`)
**Manual steps:** the user, in the Clerk dashboard: add an iOS native application (Apple Team ID and the bundle id from 11.10, or Expo Go's for now) and allow the `jora://` redirect URL. The user copies the publishable key into `apps/mobile/.env.local`. The user does every sign-in during checks.
**Stop and ask if:** Convex rejects the Clerk token from the app (check `convex/auth.config.ts` with the user; do not edit it); `setRole` or `setUsername` need arguments that the web onboarding does not send.

**Acceptance:**
- The user signs up a new account in the Simulator, gets the email code, picks a username and lands on the Home tab. The website shows the same account as a creator.
- Google sign-in returns to the app signed in.
- A brand account sees the web-only screen and cannot open the tabs.
- After Sign out and an app restart, the sign-in screen shows. A signed-in user stays signed in after a restart.
- Mobile checks from task-11.0.md pass.

**STATUS line:** `11.4 Sign-in and creator gate — Clerk email and Google, username and creator role onboarding, web-only screen for brands`
**Out of scope:** password reset screens (use Clerk's emailed link), Sign in with Apple (needed before App Store review; its own spec), brand sign-up.
