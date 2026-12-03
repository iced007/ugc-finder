# Landing page: random chats and "How it works" story

Design: the "JORA landing intro" canvas, https://claude.ai/artifact/PY5W9NnE6fbtYjYftTwmC2 (boards 06B, `HowStep`, `how-2` to `how-4`, `HowCards`, `how-phone`). Run L.1, then L.2, then L.3. If a board cannot be opened, ask the user for a screenshot.

Decisions (2026-12-03): the intro keeps its bubbles, motion and scroll arrow. Chats are picked at random. "How it works" follows one made-up order. Payment is shown in two parts with no amounts. The only new motion is a 0.3 second fade.

## L.1 Random intro chats and Find creators button

**Goal:** the intro shows different made-up chats on each load, and the hero has a "Find creators" button.

**Reads:** brand.md "Voice" and "Shape, spacing and depth"; components/landing/IntroHero.tsx, components/ui/Button.tsx

**Build:**
- components/landing/introChats.ts: three brands for each of Dhaka, Chattogram, Rajshahi and Sylhet; general replies for desktop and phone; creator handles; a pick function. Copy the words from board 06B. No emoji or exclamation marks.
- IntroHero.tsx: bubbles keep their place, size and timing but take their words from the pick. Replies name the brand they answer. No handle or general reply appears twice at once.
- The server and first client render use the same fixed chats. Pick new ones once after mount, so there is no hydration error.
- Add a "Find creators" primary button, linked to `/signup`, under the text on desktop and above the scroll arrow on phone. It rises in with the hero text.

**Files:** components/landing/introChats.ts, components/landing/IntroHero.tsx, docs/v2/STATUS.md

**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** a chat does not fit its bubble at 360px

**Acceptance:**
- Two fresh loads (clear session storage) can show different chats. No hydration error in the console.
- Motion, bubble positions, Skip intro and the scroll arrow work as before.
- "Find creators" opens `/signup`, is at least 48px tall, and covers no bubble at 360px or 1440px.
- No horizontal scroll at 360px; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `L.1 Random intro chats and Find creators button — made-up chats picked on each load, hero button to sign-up`

**Out of scope:** new bubble styles or timing, changes to the creator directory.

## L.2 How it works pictures and still cards

**Goal:** "How it works" shows four cards that follow one order from brief to payment.

**Reads:** brand.md "Colour", "Typography", "Shape, spacing and depth" and "Payments are simulated"; components/landing/HowItWorks.tsx, lib/orderStatus.ts (only `SIMULATED_PAYMENT_NOTE`)

**Build:**
- components/landing/HowPictures.tsx: four pictures from boards PicBrief, PicMatch, PicMake and PicPaid, using colour tokens. Hide decoration from screen readers.
- HowItWorks.tsx: this replaces the two-column brand and creator lists. Four numbered cards, one column on phones and two from 768px. Keep the heading and `id="how-it-works"`.
- Steps: "Write a brief", "Find your match", "Make and approve", "Post and get paid". Copy the step lines from the boards.
- Picture 4 shows the first part paid when the brand confirms the post and the rest when the live period ends, with `SIMULATED_PAYMENT_NOTE`. No amounts, and no mention of escrow or daily pay.
- Bubble words are made up and never called real customers.

**Files:** components/landing/HowPictures.tsx, components/landing/HowItWorks.tsx, docs/v2/STATUS.md

**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** the work passes 300 changed lines

**Acceptance:**
- All four cards and pictures are readable at 360px with no horizontal scroll.
- The intro's scroll arrow and the header link both land on this section.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `L.2 How it works pictures and still cards — four-step order story with two-part payment`

**Out of scope:** scroll effect (L.3), brand or creator account changes.

## L.3 How it works scroll effect

**Goal:** on desktop, the picture changes as the reader scrolls through the four steps.

**Reads:** brand.md "Shape, spacing and depth"; components/landing/HowItWorks.tsx, components/landing/HowPictures.tsx, app/page.tsx

**Build:**
- From 1024px: steps on the left, one sticky picture panel on the right (board `HowStep`). The active step has a white ground. Scrolling moves through steps 1 to 4.
- Pictures change with a 0.3 second opacity fade and nothing else. Do not take over or slow the scroll.
- Below 1024px, or with `prefers-reduced-motion`, show the L.2 cards.
- app/page.tsx: change `overflow-x-hidden` to `overflow-x-clip`, because hidden overflow stops sticky from working.
- brand.md Motion: add this fade as the second exception.

**Files:** components/landing/HowItWorks.tsx, components/landing/HowStory.tsx, app/page.tsx, docs/v2/brand.md, docs/v2/STATUS.md

**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** none
**Stop and ask if:** sticky still fails after the overflow change

**Acceptance:**
- At 1440px, scrolling down and up shows steps 1 to 4 in order with the matching picture.
- At 360px and with reduced motion on, the still cards show.
- A screen reader reads each step once. No horizontal scroll at any width.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `L.3 How it works scroll effect — sticky picture with a fade on desktop, still cards elsewhere`

**Out of scope:** changes to the intro's motion, animation on phones.
