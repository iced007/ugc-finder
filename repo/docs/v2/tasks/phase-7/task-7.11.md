# 7.11 README, screenshots, architecture diagram, demo video

Decisions: task-7.1.md. Run last.

## 7.11 README, screenshots, architecture diagram, demo video

**Goal:** someone new can understand, run and walk through JORA from the README.

**Reads:** task-7.1.md decisions; mission.md; tech-stack.md sections 1, 6, 7 and 8; roadmap.md (headings only); .env.example, package.json (`scripts`)

**Build:** replace the starter `../README.md` (the git root, one level above `repo/`) with:
- What JORA is, who it is for, and that payments are simulated.
- Screenshots: up to 8 images from `docs/screenshots/`, with alt text. Link only files that exist.
- Architecture: a Mermaid diagram of browser, Next.js on Netlify, Convex, R2 and Resend, showing that video goes straight to R2 through signed URLs. A second one with the main `post_on_page` status path.
- Run it: prerequisites, install, env vars by name, `npx convex dev`, `npm run dev`, tests. All commands say to run from `repo/`.
- Demo walkthrough: the seed commands (7.1a, 7.1b) and numbered steps for brand, creator and admin.
- Built and not built yet, taken from STATUS.md ticks only.
- A demo video link, only if the owner supplied one.

**Files:** ../README.md, docs/v2/STATUS.md
**Data:** none
**Config:** none
**Allowed new dependencies:** none
**Manual steps:** the owner takes the screenshots on demo data into `repo/docs/screenshots/`, records a 2 to 3 minute video of the walkthrough, gives its link, and approves replacing the starter README
**Stop and ask if:** no screenshots or video link are supplied, or a claim is not backed by a ticked task

**Acceptance:**
- Both diagrams render on GitHub, and every image and link opens.
- Following the commands on a clean clone starts the app and loads the demo data.
- The README has no secret, email address or real person's details, and never calls the payments real.

**STATUS line:** `7.11 README, screenshots, architecture diagram, demo video — new README with diagrams, setup, walkthrough and screenshots`

**Out of scope:** new features found missing while writing, a docs site.
