"use client";

import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { z } from "zod";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { ORDER_TEXT_MAX_CHARS } from "@/convex/lib/config";
import { APP_NAME } from "@/lib/config";

const noteSchema = z
  .string()
  .trim()
  .min(1, "Write a note first.")
  .max(
    ORDER_TEXT_MAX_CHARS,
    `The note must be ${ORDER_TEXT_MAX_CHARS} characters or fewer.`,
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
          : "Could not send the note. Please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="block">
        <span className="text-ink font-semibold">New note</span>
        <textarea
          className="border-line bg-canvas text-ink mt-2 block w-full rounded-xl border p-3 text-base disabled:opacity-50 sm:text-sm"
          disabled={sending}
          maxLength={ORDER_TEXT_MAX_CHARS}
          onChange={(event) => setBody(event.currentTarget.value)}
          rows={3}
          value={body}
        />
      </label>
      <p className="text-ink-soft text-right">
        {body.length}/{ORDER_TEXT_MAX_CHARS}
      </p>
      {error && (
        <p role="alert" className="text-danger break-words">
          {error}
        </p>
      )}
      <button
        className="bg-ink text-canvas min-h-11 w-full rounded-full px-6 py-3 font-semibold disabled:opacity-50 sm:w-auto"
        disabled={sending || body.trim() === ""}
        onClick={handleSend}
        type="button"
      >
        {sending ? "Sending…" : "Send"}
      </button>
    </div>
  );
}

/** The notes between an order's brand and creator, updated live. */
export function OrderNotes({ orderId }: { orderId: Id<"orders"> }) {
  const data = useQuery(api.messages.listForOrder, { orderId });

  if (!data) {
    return null;
  }

  return (
    <section className="border-line bg-paper space-y-4 rounded-2xl border p-5 text-sm sm:p-8">
      <h2 className="text-ink font-semibold">Notes</h2>
      {data.notes.length === 0 ? (
        <p className="text-ink-soft">
          No notes yet. Ask about the brief here. Keep payments on {APP_NAME}.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.notes.map((note) => (
            <li className="border-line border-l-2 pl-3" key={note._id}>
              <p className="text-ink-soft">
                <span className="text-ink font-semibold">
                  {note.fromMe ? "You" : SIDE_LABELS[note.side]}
                </span>{" "}
                · {dateTimeFormat.format(note.createdAt)}
              </p>
              {/* Plain text: React escapes it, and line breaks are kept. */}
              <p className="text-ink [overflow-wrap:anywhere] whitespace-pre-wrap">
                {note.body}
              </p>
            </li>
          ))}
        </ul>
      )}
      {data.open ? (
        <NoteForm orderId={orderId} />
      ) : (
        <p className="text-ink-soft">Notes are closed</p>
      )}
    </section>
  );
}
