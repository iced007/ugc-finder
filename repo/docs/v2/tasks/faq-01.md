# FAQ 01: anyone can hire anyone

Goal: a public FAQ page built around one idea: anyone can hire anyone on JORA. Hiring is open to individuals as well as brands, and the role choice says so. Owner decisions, 2026-12-19.

FQ.1 and FQ.3 run on `main`, in any order, one per session. FQ.2 and then FQ.4 run on the `waiting` branch, after FQ.1. The owner tells the agent to switch to `waiting`, and back to `main` to tick STATUS.md.

**`waiting` has a different layout.** The web app sits at the repo root there: `components/…` and `app/…` mean `repo/components/…` and `repo/app/…`, not `repo/apps/web/…`. `waiting` gets the FAQ by porting FQ.1's files, not by merging `main`.

Rules for every task here:

- **Individuals can hire.** People with no business (personal brands, events, side hustles) use the `brand` role. Nothing in the data or role key changes; only the words do.
- **No follower minimum.** Admin review turns away poor sample videos and fake (bot) followers.
- **One role per account.** No role switch.
- **Keep the model off the public page.** The FAQ says what happens, never how it works: no payment split or percentages, no report window or live-period length, no revision count, no fee, nothing about payouts being paid by hand, no dispute rules, no refund maths. Copy the wording below exactly; ask before adding a question.
- **Voice:** `docs/v2/brand.md`, "Voice" and "Payments are simulated". No money amounts, and never "escrow", "safe", "protected" or "guaranteed".
- **One content file.** All questions and answers live in `components/landing/faqContent.tsx`, so the `waiting` branch can reword them without touching the page.

## Copy (main)

Intro: none. Sections, questions and answers, in this order:

**The idea**
- What does "anyone can hire anyone" mean? — Anyone can hire a creator on JORA: a big brand, a small shop, a freelancer, or someone planning an event. You don't need a business, an agency or a big budget. You need a brief. And anyone who makes good videos can join as a creator.
- I don't have a business. Can I still hire? — Yes. People use JORA to: (list) promote themselves as a freelancer, tutor or coach; get the word out about an event, such as a launch, a wedding or a show; sell a side hustle they run from home. (After the list) Sign up as someone who wants to hire and use your own name.
- Do I need a lot of followers to join as a creator? — No. There is no follower minimum. We review every creator before they're listed. We turn away profiles with poor sample videos or fake (bot) followers, so you can trust that every creator on JORA is real.
- Can I hire and create from the same account? — Not yet. Each account either hires or creates. If you want to do both, use a separate account for each.
- Why use JORA instead of messaging a creator directly? — You get a clear brief, a record of what was agreed, and payment through JORA. Neither side has to chase the other.

**For people hiring**
- How do I hire a creator? — Complete your profile, browse creators by category and price, and watch their samples. Then send a brief to the creator you like.
- What can I order? — A post on the creator's own page, the video itself, or both.
- Can creators come to me instead? — Yes. Post a campaign and let creators apply, or invite the ones you like.
- Do I need to send the product? — If your brief needs it, send it by courier. The creator confirms in the app when it arrives.
- What if the draft isn't quite right? — You can ask for changes before anything is posted.

**For creators**
- How do I join? — Sign up for free. Add sample videos, your social accounts, your categories and your price. We review your profile before it appears in the directory.
- Do I post on my own page? — Yes. People hire you for your page and your audience.
- Can I turn down an order? — Yes. You can decline any order you don't want to take.
- When do I get paid? — Automatically, on a schedule shown in each order. You don't have to chase anyone for your money.
- How do I withdraw my earnings? — Add your bKash, Nagad or Rocket number to your profile and request a withdrawal.

**Payments and support**
- How does payment work? — You pay through JORA when you place the order. The creator is paid once their post is up.
- What if something goes wrong? — Report it in the order and our team looks into it. If a post comes down before it should, you don't pay for the time it wasn't up.
- Is real money moving yet? — Not yet. We're in test mode, then `SIMULATED_PAYMENT_NOTE` from `lib/orderStatus.ts` (import it; don't retype it).

## Copy (waiting branch, FQ.2)

Same sections and answers as main, with these changes only:

- Intro, above the first section: "JORA isn't open yet. This is how it will work when we open. Join the waitlist to hear first."
- "I don't have a business. Can I still hire?": the last line reads "Join the waitlist now. When we open, sign up as someone who wants to hire and use your own name."
- "How do I join?": starts "Join the waitlist. When we open, sign up for free." and the rest stays.
- Replace "Is real money moving yet?" with "When can I use JORA?" — "We're not open yet. Nothing can be bought, sold or paid for on the site today. Join the waitlist and we'll tell you when we open."
- "Join the waitlist" in the intro and in that last answer is a link to `/waitlist`.

## FQ.1 FAQ page

**Goal:** `/faq` shows the FAQ, and the footer and sitemap link to it.

**Reads:** this file's rules and "Copy (main)"; `docs/v2/brand.md` sections "Voice" and "Payments are simulated"; `app/terms/page.tsx` as the model for metadata.

**Build:**
- `components/landing/faqContent.tsx`: `FAQ_INTRO` (`ReactNode | null`, `null` on main) and `FAQ_SECTIONS: { title: string; items: { question: string; answer: ReactNode }[] }[]` holding "Copy (main)" exactly.
- `app/faq/page.tsx`, its own layout with `Header` and `Footer`: a rickshaw band on `night` (display heading "Anyone can hire anyone." with "anyone." in `pink-light`, a lead line, and a section index on the right that jumps to each section), then the sections in kantha (heading and count on the left, a white card of questions on the right on desktop). Heading sizes in rem so they scale with text size, then a `sand` closing band with "Post a brief" and "Join as a creator". The owner asked for the rickshaw band (2026-12-19). Metadata: title "FAQ", a one-line description, canonical `/faq`. Show `FAQ_INTRO` if it is set, then each section as an `h2` and each item as a native `<details>`/`<summary>`, closed by default. The summary row is at least 44px tall, shows the question, and has a chevron that turns when the item opens (no turn under `prefers-reduced-motion`) and the navy focus ring.
- `components/landing/Footer.tsx`: in the Product column, replace "How it works" with `{ label: "FAQ", href: "/faq" }` (owner, 2026-12-19).
- `app/sitemap.ts`: add `/faq`, `changeFrequency` "monthly", priority 0.5.

**Files:** `components/landing/faqContent.tsx`, `app/faq/page.tsx`, `app/layout.tsx` (theme-color `#FAF8F5`, owner 2026-12-19), `components/landing/Footer.tsx`, `app/sitemap.ts`, `docs/v2/STATUS.md`

**Data:** none. **Config:** none. **Allowed new dependencies:** none.

**Manual steps:** commit the open work on `Footer.tsx` and `sitemap.ts` before this task.

**Stop and ask if:** those files still have uncommitted changes, or the copy seems to break a brand.md rule.

**Acceptance:**
- `/faq` shows the 4 sections and 18 questions in the order above, all closed. Each opens and closes with a click and with Enter or Space.
- The last answer shows the exact `SIMULATED_PAYMENT_NOTE` text.
- The footer's Product column links to `/faq` and no longer to "How it works"; `/sitemap.xml` lists `/faq`.
- Usable at 360px with no horizontal scroll; every question row is at least 44px tall.
- `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `FQ.1 FAQ page — /faq with 18 questions in faqContent, footer link, sitemap entry`

**Out of scope:** FAQ JSON-LD, search or filters, Bangla copy, any question not listed above.

## FQ.2 FAQ page on the waitlist site

**Goal:** jora.bd (the `waiting` branch) has `/faq`, worded for a site that only takes waitlist sign-ups.

**Reads:** this file's rules and both "Copy" sections; FQ.1's five files on `main`, read with `git show main:<path>`, to port them.

**Build:**
- Port FQ.1 to `waiting`'s layout: `components/landing/faqContent.tsx`, `app/faq/page.tsx`, the footer's FAQ link (Product column, in place of "How it works") and the `/faq` entry in `app/sitemap.ts`.
- In `faqContent.tsx`, set `FAQ_INTRO` and make the changes in "Copy (waiting branch, FQ.2)". The waitlist links go to `/waitlist`. Drop the `SIMULATED_PAYMENT_NOTE` import, since that answer is replaced.
- Waiting-only difference: until launch, `waiting` keeps its own `faqContent.tsx`.

**Files (on `waiting`):** `components/landing/faqContent.tsx`, `app/faq/page.tsx`, `components/landing/Footer.tsx`, `app/sitemap.ts`; then `docs/v2/STATUS.md` on `main`

**Data:** none. **Config:** none. **Allowed new dependencies:** none.

**Manual steps:** the owner tells the agent to switch to `waiting` after FQ.1 is committed on `main`, and back to `main` at the end.

**Stop and ask if:** FQ.1 is not committed on `main`, or porting needs any file not listed.

**Acceptance:**
- On `waiting`, `/faq` shows the intro, and both waitlist links open `/waitlist`.
- No answer says "sign up" without "when we open", and none says payments happen today.
- The footer links to `/faq`; `/sitemap.xml` lists it.
- Usable at 360px; `npm run typecheck` and `npm run lint` pass on `waiting`.

**STATUS line:** `FQ.2 FAQ page on the waitlist site — FQ.1 ported to waiting, waitlist intro and links, not-open-yet answer`

**Out of scope:** the hero and the waitlist form (FQ.4), changes to `main` other than STATUS.md, deploying.

## FQ.3 Hiring wording on the role choice

**Goal:** the role choice says "I want to hire", so individuals see that they can hire too.

**Reads:** this file's rules; `docs/v2/brand.md` section "Voice".

**Build:**
- `components/auth/RoleChoice.tsx`: the `brand` choice's label becomes "I want to hire" and its description becomes "Brands, shops and individuals. Find the right creator." The creator choice, the `role` values and the behaviour don't change.
- `docs/v2/brand.md`, "Voice": the role-choice exception reads ("I'm a creator", "I want to hire").

**Files:** `components/auth/RoleChoice.tsx`, `docs/v2/brand.md`, `docs/v2/STATUS.md`

**Data:** none. **Config:** none. **Allowed new dependencies:** none. **Manual steps:** none.

**Stop and ask if:** "I'm a brand" appears anywhere else a user sees it during sign-up.

**Acceptance:**
- `/onboarding` shows "I'm a creator" and "I want to hire". Choosing "I want to hire" still sets the `brand` role and opens `/brand` (not verified without sign-in).
- Usable at 360px with both buttons at least 44px tall; `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `FQ.3 Hiring wording on the role choice — "I want to hire" for the brand role, brand.md updated`

**Out of scope:** renaming the `brand` role, routes or other "brand" wording; the "Business name" label on the brand profile (the owner kept it, 2026-12-19); the revision limit.

## FQ.4 One waitlist button and the FAQ in the hero

**Goal:** on jora.bd, the hero has one main action, "Join the waitlist", with "Read the FAQ" beside it, and the waitlist uses the hiring wording. Owner decision, 2026-12-19: the waitlist form already asks for the role, so one button loses no data.

**Reads:** this file's rules; `docs/v2/brand.md` section "Voice"; on `waiting`, `HeroButtons` in `components/landing/IntroHero.tsx`, `ROLES` and the role error in `components/landing/WaitlistForm.tsx`, and the Product column in `components/landing/Footer.tsx`.

**Build:**
- `HeroButtons`: the first button reads "Join the waitlist" on phone and desktop and links to `/waitlist` with no role (marigold, arrow on desktop, as now). The second reads "Read the FAQ" and links to `/faq` (night-outline, as now). Keep the sizes, the 48px minimum height and the layout.
- `WaitlistForm.tsx` `ROLES`: the `brand` option reads "I want to hire", with the line "Brands, shops and individuals." The creator option stays. The missing-role error reads "Choose one to continue." The `brand` and `creator` values don't change.
- `Footer.tsx` Product column: "Brand waitlist" becomes "Hire waitlist". Both footer links keep their `?role=` addresses.

**Files (on `waiting`):** `components/landing/IntroHero.tsx`, `components/landing/WaitlistForm.tsx`, `components/landing/Footer.tsx`; then `docs/v2/STATUS.md` on `main`

**Data:** none. The waitlist still saves `brand` or `creator`. **Config:** none. **Allowed new dependencies:** none.

**Manual steps:** the owner tells the agent to switch to `waiting` after FQ.2, and back to `main` at the end.

**Stop and ask if:** `/faq` doesn't exist on `waiting` yet, or "Brand waitlist" or "I'm a brand" appears anywhere else a visitor sees it.

**Acceptance:**
- The hero shows "Join the waitlist" and "Read the FAQ" at 360px and on desktop, side by side on phones with no wrapped or cut text, both at least 44px tall.
- "Join the waitlist" opens `/waitlist` with neither role chosen; submitting without one shows "Choose one to continue."
- `/waitlist?role=brand` opens with "I want to hire" chosen; `/waitlist?role=creator` with "I'm a creator".
- `npm run typecheck` and `npm run lint` pass on `waiting`.

**STATUS line:** `FQ.4 One waitlist button and the FAQ in the hero — Join the waitlist plus Read the FAQ, I want to hire on the form and footer`

**Out of scope:** the hero's text, intro animation or chats; the waitlist backend; changes on `main` other than STATUS.md.
