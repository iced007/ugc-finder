# 11.12 App styling from the iOS design canvas

The design is the "JORA iOS app design" canvas (claude.ai artifact 58KsiA7dFLioLQ1dUnKaXz): boards Home (creator app), Tokens, Motion map, Welcome, Matched (creator). Owner decisions, 2026-12-16: creator screens only (the canvas's brand boards stay for a later phase); Liquid Glass comes from the system tab bar (`expo-router/native-tabs`), so `expo-glass-effect` is not needed; Profile and Payout move out of the tab group so they can be pushed over the tabs. Glass only on the tab bar and navigation bar (brand.md, Colour rules). Run 11.12a, then 11.12b; 11.12c and 11.12d can run any time after.

## 11.12a Native tab bar and colour tokens

**Goal:** the creator app has the iOS Liquid Glass tab bar with SF Symbol icons, and the canvas colour tokens.

**Reads:** the canvas boards Tokens and Motion map; `docs/v2/brand.md` Colour rules.

**Build:**
- `git mv` `home.tsx`, `orders/`, `samples.tsx` and `earnings.tsx` from `app/(creator)/` into `app/(creator)/(tabs)/`. URLs do not change.
- `app/(creator)/(tabs)/_layout.tsx`: `NativeTabs` with Home (`house`), Orders (`shippingbox`, badge with the paid_in_escrow count), Samples (`play.rectangle`), Earnings (`banknote`); `.fill` symbol when selected; tint `colors.primary`. This replaces the JS `Tabs` from 11.3.
- `app/(creator)/_layout.tsx`: a `Stack` with `(tabs)`, `profile` and `payout` (both keep their own Back button; swipe back works).
- `lib/theme.ts`: add the canvas tokens primaryFill, done, attention, progress, danger, thread (each with a soft ground), segment; `type.h1` becomes the iOS large title (34/41).
- `lib/orderText.ts` tone colours and `components/Field.tsx` error colour use those tokens.

**Files:** `app/(creator)/_layout.tsx`, `app/(creator)/(tabs)/_layout.tsx` (new), the four moved screens, `lib/theme.ts`, `lib/orderText.ts`, `components/Field.tsx`, `docs/v2/STATUS.md`

**Allowed new dependencies:** none

**Acceptance:**
- On an iOS 26 Simulator the tab bar floats as Liquid Glass with four icons; the selected icon is filled navy; Orders shows a badge when an order waits for an answer.
- Home's profile steps and Earnings' payout link open Profile and Payout over the tabs; Back and swipe back return.
- `npm run typecheck` and `npm run lint` pass in `apps/mobile`.

**STATUS line:** `11.12a Native tab bar and tokens — Liquid Glass NativeTabs with SF Symbols, Profile and Payout pushed over the tabs, canvas colour tokens`

## 11.12b Order rows, Home and timeline

**Goal:** the main creator screens look like the canvas Home board.

**Build:**
- Every tab keeps its in-screen title at the iOS large-title size (34pt, from `type.h1`). A native collapsing large title (`headerLargeTitle` on the Orders stack) was tried on 2026-12-16 and drew no title text inside native tabs on the iOS 27.3 Simulator, so it is left out.
- `OrderRow`: brand initials avatar, title and detail, status pill under the detail so long labels wrap (Live pill has the pulsing pink dot, still under Reduce Motion), chevron; press shrinks to 97%.
- Home: large title "Home" with a greeting line under it; status pill uses attention (waiting) or done (approved) colours; buttons 12px radius.
- `Timeline`: done order steps use the thread red, the latest step a larger dot.

**Files:** `components/OrderRow.tsx`, `app/(creator)/(tabs)/home.tsx`, `components/Timeline.tsx`, `docs/v2/STATUS.md`

**Allowed new dependencies:** none

**Acceptance:**
- Orders: rows show avatar, pill and chevron; a Live order's dot pulses, and stops with Reduce Motion on.
- Home shows "Home", the greeting and the coloured status pill.
- Usable on a 375pt-wide iPhone; tap targets at least 44pt.
- `npm run typecheck` and `npm run lint` pass in `apps/mobile`.

**STATUS line:** `11.12b Rows, Home and timeline — canvas order rows with Live pulse, Home greeting and pill, thread-red timeline`

## 11.12c Welcome intro and Matched screen

**Goal:** signed-out users land on the Welcome board's night screen, and accepting an order plays the Matched board.

**Reads:** canvas boards Welcome (Main), Welcome largest text, Matched (creator) and the "Welcome: when it plays" note; `apps/web/public/footer/buriganga-night.svg` and `apps/web/public/map/bangladesh.svg` (copied, not edited).

**Build:**
- `react-native-svg` (owner-approved 2026-12-16). The scene and map are generated string modules in `assets/art/` (copied from the website files), drawn with `SvgXml`; the wordmark is `components/JoraLogo.tsx` with a blinking record dot.
- `app/(auth)/welcome.tsx` is the first signed-out screen: canvas fades to night, the logo starts large in the middle, blinks twice and glides top left, the river scene rises, then the headline, lead and buttons (Get started → sign-up, I have an account → sign-in). Once per install (`expo-secure-store` flag); a tap skips; Reduce Motion and later visits show the last frame; at the largest text size the scene hides, the words scroll and the buttons stay pinned.
- `app/(creator)/(tabs)/orders/matched/[orderId].tsx` opens as a full-screen cover after Accept: জোড়া হলো · Matched, the brand and creator dots glide together on the map with a halo, the two cards swing in, the held amount, Open the order (back to the order) and Message the brand (the chat).
- The iOS launch screen colour (plain canvas) is set with the app identity in 11.10.

**Files:** `package.json`, `assets/art/riverScene.ts`, `assets/art/bangladeshMap.ts`, `components/JoraLogo.tsx`, `lib/theme.ts` (night colours), `app/(auth)/_layout.tsx`, `app/(auth)/welcome.tsx`, `app/(creator)/(tabs)/orders/_layout.tsx`, `app/(creator)/(tabs)/orders/[orderId].tsx`, `app/(creator)/(tabs)/orders/matched/[orderId].tsx`, `docs/v2/STATUS.md`

**Allowed new dependencies:** `react-native-svg`

**Acceptance:**
- First launch signed out: the intro plays once; a tap skips it; the next visit and Reduce Motion show the last frame.
- Accepting an order shows Matched with the brand, the creator and the held amount; Close and Open the order return to the order.
- `npm run typecheck` and `npm run lint` pass in `apps/mobile`.

**STATUS line:** `11.12c Welcome and Matched — night Welcome intro once per install, Matched moment after accepting`

## 11.12d Brand fonts

**Goal:** titles use Plus Jakarta Sans and all other text uses Inter, as on the website (brand.md, Typography).

**Build:**
- Owner approved the packages on 2026-12-16. Install with `npx expo install` so the versions match the SDK.
- `app/_layout.tsx` loads Plus Jakarta Sans 700 and 800 and Inter 400, 500, 600 and 700 with `useFonts`, keeps the splash screen up until they load, and goes on with the system font if loading fails.
- `lib/theme.ts`: a `fonts` map; `type.h1` to `h3` use Plus Jakarta Sans, the rest Inter; each token names the family for its weight.
- Every style that sets `fontWeight` or a font size without a `type` token names the family for that weight instead (iOS cannot pick a weight inside a loaded font family on its own).

**Files:** `package.json` (and the lockfile `npm` updates), `app/_layout.tsx`, `lib/theme.ts`, and the screens and components that set `fontWeight`: `earnings.tsx`, `home.tsx`, `orders/[orderId].tsx`, `payout.tsx`, `profile.tsx`, `OrderRow.tsx`, `ProfilePhoto.tsx`, `SampleRow.tsx`, `Timeline.tsx`, `order/ShippingStep.tsx`; `docs/v2/STATUS.md`. A `git mv` is not involved; the rule of 8 files is waived by the owner for this mechanical change.

**Allowed new dependencies:** `@expo-google-fonts/plus-jakarta-sans`, `@expo-google-fonts/inter`

**Acceptance:**
- On the Simulator, titles show Plus Jakarta Sans and body text, labels and buttons show Inter; bold text stays bold.
- Money keeps tabular figures.
- `npm run typecheck` and `npm run lint` pass in `apps/mobile`.

**STATUS line:** `11.12d Brand fonts — Plus Jakarta Sans titles and Inter text, loaded at start behind the splash screen`

## Board match, creator side (11.12e to 11.12i)

Owner decision, 2026-12-16: match the creator boards (Home, Home largest text, Motion map). Tabs become Home, Briefs, Orders, Chat, Profile as on the Home board; Samples and Earnings are pushed from Profile (`git mv` back to `app/(creator)/`). No backend changes: Briefs reads `applications.listOpen` and applying stays on jora.bd (the campaign terms live there); Chat uses the order notes (`messages.listForOrder`, `messages.send`). Glass only on the ⋯ button and its menu (brand.md), from `expo-glass-effect` (owner-approved), solid white under Reduce Transparency. Rows stack when the text size is very large (Home largest-text board).

### 11.12e Shell: tabs, top bar and ⋯ menu
**Files:** `app/(creator)/(tabs)/_layout.tsx`, `app/(creator)/_layout.tsx`, `components/LargeTitleScreen.tsx` (new: large title and greeting that hand over to a small title in the bar on scroll, ⋯ glass button with a spring menu: Payouts, Edit profile, Sign out), `package.json`, the two moved screens.
**Acceptance:** five tabs with SF Symbols; ⋯ opens and closes the menu; Samples and Earnings open from Profile with a Back button.
**STATUS line:** `11.12e Board shell — five tabs, collapsing large title, glass ⋯ menu`

### 11.12f Home as on the board
**Files:** `app/(creator)/(tabs)/home.tsx`, `components/OrderRow.tsx`
**Build:** Needs you card (first item from `dashboard.creatorHome`, pill, action button opens the order), Held for you card (`earnings.getMine` pending and paid), Orders as one grouped card; the setup card stays only while setup is unfinished.
**STATUS line:** `11.12f Home board — Needs you card, Held for you, grouped orders`

### 11.12g Orders as on the board
**Files:** `app/(creator)/(tabs)/orders/index.tsx`, `app/(creator)/(tabs)/orders/_layout.tsx`, `app/(creator)/(tabs)/orders/[orderId].tsx`
**Build:** Active / Done segmented control with a sliding thumb, one grouped card with the amount and pill on the right, orders waiting for an answer on top; the order opens as a native sheet (the page behind scales back, swipe down closes) with a close button.
**STATUS line:** `11.12g Orders board — Active/Done switch, grouped rows, order as a sheet`

### 11.12h Profile tab
**Files:** `app/(creator)/(tabs)/me.tsx` (new)
**Build:** initials avatar, name, @handle · category, rows: Edit profile, My rate, Samples, Earnings, Payouts.
**STATUS line:** `11.12h Profile tab — avatar, handle and settings rows`

### 11.12i Briefs and Chat tabs
**Files:** `app/(creator)/(tabs)/briefs.tsx` (new), `app/(creator)/(tabs)/chat.tsx` (new), `app/(creator)/chat/[orderId].tsx` (new)
**Build:** Briefs lists open campaigns as board cards (New badge for the first day, budget, places left, apply by) and opens jora.bd to apply; signed-in creators who are not approved see why the list is empty. Chat lists the creator's orders as threads; a thread shows the order notes with a send field, read-only once the order is closed.
**STATUS line:** `11.12i Briefs and Chat tabs — open briefs from campaigns, order notes as chats`

**Acceptance (all parts):** matches the boards on an iPhone Simulator; usable at the largest text size; tap targets at least 44pt; `npm run typecheck` and `npm run lint` pass.
