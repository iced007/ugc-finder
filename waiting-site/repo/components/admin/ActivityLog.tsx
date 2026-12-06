"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { useState } from "react";

import { buttonClass } from "@/components/ui/Button";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { ADMIN_PAGE_SIZE } from "@/convex/lib/config";
import { StatusChip } from "@/components/ui/StatusChip";
import { actorLabel, STATUS_LABELS, STATUS_TONES } from "@/lib/orderStatus";

type Actor = Doc<"orderEvents">["actor"];

const FILTERS: { actor: Actor | undefined; label: string }[] = [
  { actor: undefined, label: "All" },
  { actor: "brand", label: "Brand" },
  { actor: "creator", label: "Creator" },
  { actor: "admin", label: "Admin" },
  { actor: "system", label: "Automatic" },
];

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

/**
 * Order status changes, newest first, for every order or just one. One order's
 * log also shows the messages between its brand and creator.
 */
export function ActivityLog({
  backLabel = "Show all activity",
  orderId,
  onShowAll,
}: {
  backLabel?: string;
  orderId?: Id<"orders">;
  onShowAll: () => void;
}) {
  const [actor, setActor] = useState<Actor | undefined>(undefined);
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listEvents,
    { orderId, actor },
    { initialNumItems: ADMIN_PAGE_SIZE },
  );
  const notes = useQuery(
    api.admin.listOrderNotes,
    orderId === undefined ? "skip" : { orderId },
  );
  // Kept, so the heading survives a filter that has no rows.
  const [title, setTitle] = useState<string>();

  if (results.length > 0 && results[0].title !== title) {
    setTitle(results[0].title);
  }

  const loading =
    status === "LoadingFirstPage" ||
    (orderId !== undefined && notes === undefined);
  // Older changes may not be loaded yet, so older messages wait for them.
  const since =
    status === "Exhausted" ? 0 : (results.at(-1)?.createdAt ?? Infinity);
  const entries = [
    ...results.map((event) => ({ ...event, kind: "change" as const })),
    ...(notes ?? [])
      .filter(
        (note) =>
          (actor === undefined || note.side === actor) &&
          note.createdAt >= since,
      )
      .map((note) => ({ ...note, kind: "message" as const })),
  ].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="space-y-4">
      {orderId !== undefined && (
        <div className="space-y-2">
          <h2 className="text-xl font-bold [overflow-wrap:anywhere]">
            Activity for {title ?? "this order"}
          </h2>
          <button
            className={buttonClass({
              variant: "secondary",
              className: "w-full sm:w-auto",
            })}
            onClick={onShowAll}
            type="button"
          >
            {backLabel}
          </button>
        </div>
      )}

      <div aria-label="Actor" className="flex flex-wrap gap-2" role="group">
        {FILTERS.map((filter) => (
          <button
            aria-pressed={actor === filter.actor}
            className="border-line bg-card text-ink aria-pressed:bg-primary-soft aria-pressed:text-primary min-h-11 min-w-11 rounded-full border px-4 text-sm font-semibold aria-pressed:font-semibold"
            key={filter.label}
            onClick={() => setActor(filter.actor)}
            type="button"
          >
            {filter.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-ink-soft text-sm">Loading activity…</p>
      ) : entries.length === 0 ? (
        <p className="bg-card text-ink-soft rounded-(--radius-card) p-4 text-sm">
          No activity
        </p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) =>
            entry.kind === "change" ? (
              <li
                className="border-line bg-card space-y-1 rounded-(--radius-card) border p-4 text-sm [overflow-wrap:anywhere]"
                key={entry._id}
              >
                <p className="text-ink-soft">
                  {dateTimeFormat.format(entry.createdAt)} · {entry.title} ·{" "}
                  {entry.businessName} → {entry.displayName}
                </p>
                <p className="font-semibold">
                  <StatusChip tone={STATUS_TONES[entry.from]}>
                    {STATUS_LABELS[entry.from]}
                  </StatusChip>{" "}
                  →{" "}
                  <StatusChip tone={STATUS_TONES[entry.to]}>
                    {STATUS_LABELS[entry.to]}
                  </StatusChip>
                </p>
                <p>{actorLabel(entry.actor)}</p>
              </li>
            ) : (
              <li
                className="border-line bg-accent-soft space-y-1 rounded-(--radius-card) border p-4 text-sm [overflow-wrap:anywhere]"
                key={entry._id}
              >
                <p className="text-ink-soft">
                  {dateTimeFormat.format(entry.createdAt)} · Message
                </p>
                <p className="font-semibold">
                  {entry.senderName} ({actorLabel(entry.side)})
                </p>
                <p className="whitespace-pre-wrap">{entry.body}</p>
              </li>
            ),
          )}
        </ul>
      )}

      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <button
          className={buttonClass({
            variant: "secondary",
            className: "w-full sm:w-auto",
          })}
          disabled={status === "LoadingMore"}
          onClick={() => loadMore(ADMIN_PAGE_SIZE)}
          type="button"
        >
          {status === "LoadingMore" ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
