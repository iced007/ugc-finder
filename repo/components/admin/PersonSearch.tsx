"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { type ReactNode, useState } from "react";

import { OrderList } from "@/components/admin/OrderList";
import { buttonClass } from "@/components/ui/Button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { actorLabel } from "@/lib/orderStatus";

export type Person = NonNullable<
  FunctionReturnType<typeof api.admin.searchPeople>
>[number];

/**
 * A search by brand or creator name above `children`. A picked match shows that
 * person's orders instead.
 */
export function PersonSearch({
  children,
  onSelect,
  onShowActivity,
  person,
}: {
  children: ReactNode;
  onSelect: (person: Person | undefined) => void;
  onShowActivity: (orderId: Id<"orders">) => void;
  person?: Person;
}) {
  const [name, setName] = useState("");
  const matches = useQuery(
    api.admin.searchPeople,
    name.trim() === "" ? "skip" : { name },
  );

  if (person !== undefined) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold [overflow-wrap:anywhere]">
          Orders of {person.name} ({actorLabel(person.side)})
        </h2>
        <button
          className={buttonClass({
            variant: "secondary",
            className: "w-full sm:w-auto",
          })}
          onClick={() => onSelect(undefined)}
          type="button"
        >
          Show all activity
        </button>
        <OrderList
          key={person.userId}
          onShowActivity={onShowActivity}
          party={{ side: person.side, userId: person.userId }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="text-ink text-sm font-semibold">
          Search by brand or creator name
        </span>
        <input
          className="border-line bg-card text-ink mt-2 block min-h-11 w-full rounded-xl border px-3 text-base sm:w-72 sm:text-sm"
          onChange={(event) => setName(event.currentTarget.value)}
          type="search"
          value={name}
        />
      </label>

      {name.trim() !== "" &&
        (matches === undefined ? (
          <p className="text-ink-soft text-sm">Searching…</p>
        ) : !matches?.length ? (
          <p className="bg-card text-ink-soft rounded-(--radius-card) p-4 text-sm">
            No brand or creator found
          </p>
        ) : (
          <ul className="space-y-2">
            {matches.map((match) => (
              <li key={`${match.side}-${match.userId}`}>
                <button
                  className="border-line bg-card text-ink min-h-11 w-full rounded-(--radius-card) border px-4 py-3 text-left text-sm [overflow-wrap:anywhere]"
                  onClick={() => onSelect(match)}
                  type="button"
                >
                  <span className="font-semibold">{match.name}</span> ·{" "}
                  {actorLabel(match.side)}
                </button>
              </li>
            ))}
          </ul>
        ))}

      {children}
    </div>
  );
}
