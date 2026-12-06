# 7.10 Bangla/English toggle (if time allows)

Decisions: task-7.1.md. No library. English is the default and what the server renders. The choice is kept in the browser and applied after load. The owner reviews all Bangla text before it ships.

## 7.10a Language switch and landing page

**Goal:** a visitor switches the landing page between English and Bangla, and the choice is remembered.

**Reads:** task-7.1.md decisions; brand.md (Typography, Voice); app/layout.tsx and the component files below

**Build:**
- `lib/i18n.ts`: `en` and `bn` text objects with the same typed keys, so a missing key fails typecheck.
- `components/ui/Language.tsx`: one client file with `LanguageProvider`, `useText()` and `LanguageToggle`. Uses `useSyncExternalStore` with an English server snapshot and `localStorage` (guarded, so blocked storage still works for the visit). Sets `<html lang>` to match.
- `LanguageToggle`: a 44px button reading "বাংলা" or "English", labelled for screen readers. In `Header`.
- `app/layout.tsx`: the provider around `children`. `HowItWorks`, `CtaBand` and `Footer` take their text from `useText()`.

**Files:** lib/i18n.ts, components/ui/Language.tsx, app/layout.tsx, components/landing/Header.tsx, components/landing/HowItWorks.tsx, components/landing/CtaBand.tsx, components/landing/Footer.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the owner reviews the Bangla lines
**Stop and ask if:** Bangla text does not use the Hind Siliguri font, or the prerender checks fail

**Acceptance:**
- The toggle changes those sections at once, survives a reload, and changes `<html lang>`. There is no hydration warning in the console.
- With storage blocked, the toggle still works until reload.
- Usable at 360px in both languages with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.10a Language switch and landing page — remembered Bangla/English toggle, typed text objects, header and landing sections`

**Out of scope:** the hero speech bubbles, dashboards (7.10b), translated URLs, Bangla numerals.

## 7.10b Dashboard language

**Goal:** the dashboard menu and order status labels follow the chosen language.

**Reads:** task-7.1.md decisions; lib/i18n.ts, components/ui/Language.tsx, lib/orderStatus.ts, and the component files below

**Build:**
- `lib/i18n.ts`: menu labels and one label per order status. The English status text stays in `STATUS_LABELS`; only Bangla is added, typed by order status.
- `components/ui/Language.tsx`: add `useStatusLabel()`.
- `DashboardShell`: the toggle and translated menu links. `OrderTimeline`, `IncomingOrderList`, `BrandOrderView` and `CreatorOrderView` use `useStatusLabel()` where they show `STATUS_LABELS`.

**Files:** lib/i18n.ts, components/ui/Language.tsx, components/dashboard/DashboardShell.tsx, components/orders/OrderTimeline.tsx, components/creator/IncomingOrderList.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the owner reviews the Bangla lines; the user signs in as a brand and a creator
**Stop and ask if:** a status label is built on the server

**Acceptance:**
- In Bangla, the menu and the status labels on both order pages are Bangla; everything else stays English.
- Usable at 360px in both languages with no horizontal scroll; tap targets at least 44px. `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `7.10b Dashboard language — translated dashboard menu and order status labels`

**Out of scope:** forms, error messages, notifications, admin screens, text people write.
