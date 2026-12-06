"use client";

import { usePaginatedQuery } from "convex/react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { useState } from "react";

import { buttonClass } from "@/components/ui/Button";
import { api } from "@/convex/_generated/api";
import { ADMIN_PAGE_SIZE } from "@/convex/lib/config";

type RoleFilter = FunctionArgs<typeof api.admin.listUsers>["role"];
type User = FunctionReturnType<typeof api.admin.listUsers>["page"][number];

const FILTERS: { role: RoleFilter; label: string }[] = [
  { role: undefined, label: "All" },
  { role: "creator", label: "Creators" },
  { role: "brand", label: "Brands" },
  { role: "admin", label: "Admins" },
  { role: "none", label: "No role" },
];

const ROLE_LABELS = { creator: "Creator", brand: "Brand", admin: "Admin" };

// Bangladesh-first: the viewer's own time zone must not shift the time.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

/** What a creator's or brand's profile adds to their row. */
function profileLines({ role, profile }: User) {
  if (role !== "creator" && role !== "brand") {
    return [];
  }
  if (!profile) {
    return ["No profile yet"];
  }
  if ("businessName" in profile) {
    return [profile.businessName];
  }

  return [
    profile.displayName,
    `৳${profile.pricePerVideo.toLocaleString("en-US")} per video`,
    profile.approved ? "Approved" : "Waiting for approval",
  ];
}

/** Every user, newest first, optionally with one role. */
export function UserList() {
  const [role, setRole] = useState<RoleFilter>(undefined);
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listUsers,
    { role },
    { initialNumItems: ADMIN_PAGE_SIZE },
  );

  return (
    <div className="space-y-4">
      <div aria-label="Role" className="flex flex-wrap gap-2" role="group">
        {FILTERS.map((filter) => (
          <button
            aria-pressed={role === filter.role}
            className="border-line bg-card text-ink aria-pressed:bg-primary-soft aria-pressed:text-primary min-h-11 min-w-11 rounded-full border px-4 text-sm font-semibold aria-pressed:font-semibold"
            key={filter.label}
            onClick={() => setRole(filter.role)}
            type="button"
          >
            {filter.label}
          </button>
        ))}
      </div>

      {status === "LoadingFirstPage" ? (
        <p className="text-ink-soft text-sm">Loading users…</p>
      ) : results.length === 0 ? (
        <p className="bg-card text-ink-soft rounded-(--radius-card) p-4 text-sm">
          No users
        </p>
      ) : (
        <ul className="space-y-4">
          {results.map((user) => (
            <li
              className="border-line bg-card space-y-1 rounded-(--radius-card) border p-4 text-sm [overflow-wrap:anywhere]"
              key={user._id}
            >
              <h2 className="text-lg font-semibold">
                {user.username ?? "No username"}
              </h2>
              {user.email && <p>{user.email}</p>}
              <p className="text-ink-soft">
                {user.role ? ROLE_LABELS[user.role] : "No role"} · Joined{" "}
                {dateTimeFormat.format(user.createdAt)}
              </p>
              {profileLines(user).map((line, index) => (
                <p key={index}>{line}</p>
              ))}
            </li>
          ))}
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
