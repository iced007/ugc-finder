## 5.9 Order notes between brand and creator

**Goal:** on each order page, the brand and the creator exchange short text notes about the brief. The notes update live on both sides and become read-only when the order closes.

**Reads:** task-5.1.md (phase decisions); tech-stack.md sections 4 (`ORDER_TEXT_MAX_CHARS`, `MAX_NOTES_PER_ORDER`) and 5 (`messages`); convex/orders.ts (`getTimeline`, model for the null rules), convex/orderMachine.ts (`isOpenStatus`), convex/lib/roles.ts, convex/orders.test.ts (model for tests), components/orders/OrderTimeline.tsx (model for a live order component), lib/config.ts (`APP_NAME`), components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx

**Build:**
- `convex/schema.ts`: `messages` as in section 5, index `by_order`.
- `convex/lib/config.ts`: add `MAX_NOTES_PER_ORDER` (200).
- `convex/messages.ts`:
  - `listForOrder({ orderId: v.string() })` query. It returns `null` unless the caller is the order's brand or creator, and for a malformed ID. Otherwise it returns `{ open, notes }`: `open` is false at `draft` or when `isOpenStatus` is false, and `notes` are oldest first with `_id`, `body`, `createdAt`, `side` (`brand` or `creator`) and `fromMe`. No user IDs.
  - `send({ orderId, body })`: `requireRole(ctx, ["brand", "creator"])`, and the caller must be the order's brand or creator.
    - Rejected at `draft`. Rejected when `isOpenStatus` is false ("This order is closed.").
    - The trimmed body must be 1 to `ORDER_TEXT_MAX_CHARS` characters.
    - Rejected when the order already has `MAX_NOTES_PER_ORDER` notes.
- `components/orders/OrderNotes.tsx` (prop `orderId`):
  - The notes as a simple list: "You" or "Brand" / "Creator", time, and text with line breaks kept. Text is rendered as plain text, never as HTML.
  - A textarea with a counter and a "Send" button with a pending state and server errors. Enter adds a new line; only the button sends.
  - When `open` is false, show "Notes are closed" instead of the form.
  - Empty state: "No notes yet. Ask about the brief here. Keep payments on <APP_NAME>."
  - `null` renders nothing.
- `components/brand/BrandOrderView.tsx` and `components/creator/CreatorOrderView.tsx`: render `OrderNotes` under the timeline once the order is past `draft`.

**Files:** convex/schema.ts, convex/lib/config.ts, convex/messages.ts, convex/messages.test.ts, components/orders/OrderNotes.tsx, components/brand/BrandOrderView.tsx, components/creator/CreatorOrderView.tsx, docs/v2/STATUS.md
**Data:** `messages` (new), index `by_order`
**Config:** adds `MAX_NOTES_PER_ORDER`; uses `ORDER_TEXT_MAX_CHARS`
**Allowed new dependencies:** none
**Manual steps:** keep `npx convex dev` running to push the schema
**Stop and ask if:** attachments, read receipts, admin access to notes (Phase 6) or notifications (7.3) seem needed, or filtering phone numbers and links seems needed

**Acceptance:**
- convex-test (`convex/messages.test.ts`):
  - The brand and the creator each send a note, and `listForOrder` returns both in order, with `fromMe` true only on the caller's own note.
  - `send` is rejected for an unrelated brand, an empty body, a 1001-character body, a `cancelled` order and an order already at the note limit.
  - `listForOrder` returns `null` for an unrelated creator and for a malformed ID.
- In the browser, in two windows: a note sent by the brand appears on the creator's page without a reload, and the creator's reply appears on the brand's page the same way.
- Usable at 360px with no horizontal scroll; tap targets at least 44px. `npm test`, `npm run typecheck` and `npm run lint` pass.

**STATUS line:** `5.9 Order notes between brand and creator — messages table, role-checked listForOrder and send with limits, live OrderNotes on both order pages, read-only once closed`
**Out of scope:** attachments, editing or deleting notes, unread counts, notifications (7.3), admin view of notes (Phase 6), contact-detail filtering.
