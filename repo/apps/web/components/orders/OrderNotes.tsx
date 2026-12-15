"use client";

import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { buttonClass } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/States";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ORDER_TEXT_MAX_CHARS } from "@/convex/lib/config";
import { APP_NAME } from "@/lib/config";
import { STATUS_LABELS } from "@/lib/orderStatus";

const noteSchema = z
  .string()
  .trim()
  .min(1, "Write a message first.")
  .max(
    ORDER_TEXT_MAX_CHARS,
    `The message must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
  );

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const SIDE_LABELS = { brand: "Brand", creator: "Creator" } as const;

function NoteForm({ orderId }: { orderId: Id<"orders"> }) {
  const send = useMutation(api.messages.send);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only the button sends; Enter in the box adds a new line.
  async function handleSend() {
    setError(null);
    const note = noteSchema.safeParse(body);
    if (!note.success) {
      setError(note.error.issues[0].message);
      return;
    }

    setSending(true);
    try {
      await send({ orderId, body: note.data });
      setBody("");
    } catch (caught) {
      console.error(caught);
      setError(
        caught instanceof ConvexError
          ? String(caught.data)
          : "Could not send the message. Please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex items-end gap-2">
        <textarea
          aria-label="Message"
          className="border-line bg-card text-ink block min-h-11 min-w-0 flex-1 rounded-(--radius-control) border p-3 text-base disabled:opacity-50 sm:text-sm"
          disabled={sending}
          maxLength={ORDER_TEXT_MAX_CHARS}
          onChange={(event) => setBody(event.currentTarget.value)}
          placeholder="Type a message"
          rows={2}
          value={body}
        />
        <button
          className={buttonClass({ className: "shrink-0" })}
          disabled={sending || body.trim() === ""}
          onClick={handleSend}
          type="button"
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>
      <p className="text-ink-soft text-right text-xs">
        {body.length}/{ORDER_TEXT_MAX_CHARS}
      </p>
      {error && (
        <p role="alert" className="text-danger break-words">
          {error}
        </p>
      )}
    </div>
  );
}

type Note = NonNullable<
  FunctionReturnType<typeof api.messages.listForOrder>
>["notes"][number];

/** A timeline change, shown between the messages. */
type Update = { key: string; label: string; createdAt: number };

/**
 * Messages as bubbles, the caller's own on the right, with the order's timeline
 * changes between them in time order.
 */
function MessageList({ notes, updates }: { notes: Note[]; updates: Update[] }) {
  const list = useRef<HTMLDivElement>(null);

  // Keeps the newest message in view without moving the page.
  useEffect(() => {
    const element = list.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [notes.length, updates.length]);

  // A hidden tab has no height, so scroll again when the chat is shown.
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    let wasHidden = element.clientHeight === 0;
    const observer = new ResizeObserver(() => {
      const hidden = element.clientHeight === 0;
      if (wasHidden && !hidden) element.scrollTop = element.scrollHeight;
      wasHidden = hidden;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // A stable sort, so changes made in the same instant keep their order.
  const entries = [
    ...updates.map((update) => ({ ...update, note: null })),
    ...notes.map((note) => ({ createdAt: note.createdAt, note })),
  ].sort((a, b) => a.createdAt - b.createdAt);

  return (
    <div
      aria-label="Messages"
      className="border-line bg-canvas/40 max-h-80 min-h-24 space-y-3 overflow-y-auto rounded-2xl border p-3"
      ref={list}
      role="log"
      tabIndex={0}
    >
      {entries.map((entry) => {
        if (entry.note === null) {
          return (
            <p className="text-ink-soft text-center text-xs" key={entry.key}>
              <span className="text-ink font-semibold">{entry.label}</span> ·{" "}
              {dateTimeFormat.format(entry.createdAt)}
            </p>
          );
        }
        const { note } = entry;

        return (
          <div
            className={`flex flex-col ${note.fromMe ? "items-end" : "items-start"}`}
            key={note._id}
          >
            {/* Plain text: React escapes it, and line breaks are kept. */}
            <p
              className={`max-w-[85%] rounded-2xl px-4 py-2 [overflow-wrap:anywhere] whitespace-pre-wrap ${
                note.fromMe
                  ? "bg-primary-soft text-ink rounded-br-sm"
                  : "border-line bg-card text-ink rounded-bl-sm border"
              }`}
            >
              {note.body}
            </p>
            <p className="text-ink-soft mt-1 text-xs">
              {note.fromMe ? "You" : SIDE_LABELS[note.side]} ·{" "}
              {dateTimeFormat.format(note.createdAt)}
            </p>
          </div>
        );
      })}
      {notes.length === 0 && (
        <p className="text-ink-soft py-2 text-center">
          No messages yet. Ask about the brief here.
        </p>
      )}
    </div>
  );
}

/** Messages from the other side since the viewer's last one, for the Messages tab. */
export function useNewMessageCount(orderId: Id<"orders"> | null) {
  const data = useQuery(
    api.messages.listForOrder,
    orderId === null ? "skip" : { orderId },
  );
  if (!data) return 0;
  const notes = [...data.notes].sort((x, y) => x.createdAt - y.createdAt);
  const lastMine = notes.findLastIndex((note) => note.fromMe);
  return notes.slice(lastMine + 1).filter((note) => !note.fromMe).length;
}

/** The chat between an order's brand and creator, updated live. */
export function OrderNotes({
  orderId,
  viewer,
}: {
  orderId: Id<"orders">;
  viewer: "brand" | "creator";
}) {
  const data = useQuery(api.messages.listForOrder, { orderId });
  const timeline = useQuery(api.orders.getTimeline, { orderId });

  if (data === undefined) {
    return <LoadingState label="Loading chat…" />;
  }
  if (data === null) {
    return null;
  }

  const updates: Update[] = timeline
    ? [
        {
          key: "created",
          label: "Order created",
          createdAt: timeline._creationTime,
        },
        ...timeline.events.map((event, index) => ({
          key: `event-${index}`,
          label: STATUS_LABELS[event.to],
          createdAt: event.createdAt,
        })),
      ]
    : [];

  return (
    <section className="border-line bg-card space-y-3 rounded-(--radius-card) border p-4 text-sm sm:p-5">
      <div>
        <h2 className="text-ink text-base font-semibold">
          Chat with the {viewer === "brand" ? "creator" : "brand"}
        </h2>
        <p className="text-ink-soft leading-6">
          About this order only. Keep payments on {APP_NAME}.
        </p>
      </div>
      <MessageList notes={data.notes} updates={updates} />
      {data.open ? (
        <NoteForm orderId={orderId} />
      ) : (
        <p className="text-ink-soft">This chat is closed</p>
      )}
    </section>
  );
}
