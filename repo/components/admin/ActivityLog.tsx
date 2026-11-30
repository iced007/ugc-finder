"use client";

import { usePaginatedQuery } from "convex/react";
import { useState } from "react";

import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { ADMIN_PAGE_SIZE } from "@/convex/lib/config";
import { actorLabel, STATUS_LABELS } from "@/lib/orderStatus";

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

/** Order status changes, newest first, for every order or just one. */
export function ActivityLog({
  orderId,
  onShowAll,
}: {
  orderId?: Id<"orders">;
  onShowAll: () => void;
}) {
  const [actor, setActor] = useState<Actor | undefined>(undefined);
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listEvents,
    { orderId, actor },
    { initialNumItems: ADMIN_PAGE_SIZE },
  );
  // Kept, so the heading survives a filter that has no rows.
  const [title, setTitle] = useState<string>();

  if (results.length > 0 && results[0].title !== title) {
    setTitle(results[0].title);
  }

  return (
    <div className="space-y-4">
      {orderId !== undefined && (
        <div className="space-y-2">
          <h2 className="text-xl font-bold [overflow-wrap:anywhere]">
            Activity for {title ?? "this order"}
          </h2>
          <button
            className="border-line text-ink min-h-11 w-full rounded-full border px-6 py-3 text-sm font-semibold sm:w-auto"
            onClick={onShowAll}
            type="button"
          >
            Show all activity
          </button>
        </div>
      )}

      <div aria-label="Actor" className="flex flex-wrap gap-2" role="group">
        {FILTERS.map((filter) => (
          <button
            aria-pressed={actor === filter.actor}
            className="border-line bg-paper text-ink aria-pressed:bg-ink aria-pressed:text-canvas min-h-11 min-w-11 rounded-full border px-4 text-sm font-semibold"
            key={filter.label}
            onClick={() => setActor(filter.actor)}
            type="button"
          >
            {filter.label}
          </button>
        ))}
      </div>

      {status === "LoadingFirstPage" ? (
        <p className="text-ink-soft text-sm">Loading activity…</p>
      ) : results.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
          No activity
        </p>
      ) : (
        <ul className="space-y-2">
          {results.map((event) => (
            <li
              className="border-line bg-paper space-y-1 rounded-2xl border p-4 text-sm [overflow-wrap:anywhere]"
              key={event._id}
            >
              <p className="text-ink-soft">
                {dateTimeFormat.format(event.createdAt)} · {event.title} ·{" "}
                {event.businessName} → {event.displayName}
              </p>
              <p className="font-semibold">
                {STATUS_LABELS[event.from]} → {STATUS_LABELS[event.to]}
              </p>
              <p>{actorLabel(event.actor)}</p>
            </li>
          ))}
        </ul>
      )}

      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <button
          className="border-line text-ink min-h-11 w-full rounded-full border px-6 py-3 text-sm font-semibold disabled:opacity-50 sm:w-auto"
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
