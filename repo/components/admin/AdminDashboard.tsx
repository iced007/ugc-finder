"use client";

import { useState } from "react";

import { ActivityLog } from "@/components/admin/ActivityLog";
import {
  CreatorReviewList,
  type ReviewTab,
} from "@/components/admin/CreatorReviewList";
import { DisputeList } from "@/components/admin/DisputeList";
import { LedgerView } from "@/components/admin/LedgerView";
import { OrderList } from "@/components/admin/OrderList";
import { type Person, PersonSearch } from "@/components/admin/PersonSearch";
import { RemovalReportList } from "@/components/admin/RemovalReportList";
import { UserList } from "@/components/admin/UserList";
import { SignOutButton } from "@/components/auth/SignOutButton";
import type { Id } from "@/convex/_generated/dataModel";
import { APP_NAME } from "@/lib/config";

const ICON_PATHS = {
  menu: "M4 6h16M4 12h16M4 18h16",
  account:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 5.500c1.500-2.300 3.600-3.500 6-3.500s4.500 1.200 6 3.500",
  waiting: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2",
  approved: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-4-9 3 3 5-6",
  samples: "M4 5h16v14H4zM10 9l5 3-5 3z",
  removals: "M12 3 2 20h20L12 3Zm0 7v4m0 3v.010",
  orders: "M6 4h12v16H6zM9 9h6m-6 4h6m-6 4h3",
  users:
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10c0-4 3-6 7-6s7 2 7 6m1-10a3 3 0 0 0 0-6m2 16c0-3-1-4.500-3-5.500",
  ledger: "M3 6h18v12H3zm9 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  disputes: "M5 21V4m0 1h13l-3 4 3 4H5",
  activity: "M3 12h4l3-8 4 16 3-8h4",
};

function Icon({
  name,
  className,
}: {
  name: keyof typeof ICON_PATHS;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

type View =
  | ReviewTab
  | "activity"
  | "disputes"
  | "ledger"
  | "orders"
  | "removals"
  | "users";

const SECTIONS: {
  title: string;
  menu: string;
  items: { id: View; label: string }[];
}[] = [
  {
    title: "Creator Management",
    menu: "Creators",
    items: [
      { id: "waiting", label: "Waiting" },
      { id: "approved", label: "Approved" },
    ],
  },
  {
    title: "Sample Management",
    menu: "Samples",
    items: [{ id: "samples", label: "New samples" }],
  },
  {
    title: "Order Management",
    menu: "Orders",
    items: [
      { id: "orders", label: "All orders" },
      { id: "disputes", label: "Disputes" },
      { id: "removals", label: "Removal reports" },
      { id: "activity", label: "Activity log" },
    ],
  },
  {
    title: "User Management",
    menu: "Users",
    items: [{ id: "users", label: "All users" }],
  },
  {
    title: "Money",
    menu: "Money",
    items: [{ id: "ledger", label: "Ledger" }],
  },
];

const NAV_ITEM =
  "flex min-h-11 w-full items-center px-6 text-left text-sm transition-colors hover:bg-canvas";

export function AdminDashboard() {
  // null is the index with the management cards.
  const [view, setView] = useState<View | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // The one order the activity log shows; undefined is every order.
  const [activityOrderId, setActivityOrderId] = useState<Id<"orders">>();
  // The searched brand or creator, kept while one of their orders is open.
  const [person, setPerson] = useState<Person>();

  const viewLabel =
    SECTIONS.flatMap((section) => section.items).find(
      (item) => item.id === view,
    )?.label ?? "Index";

  function show(next: View | null, orderId?: Id<"orders">) {
    setView(next);
    setActivityOrderId(orderId);
    if (orderId === undefined) {
      setPerson(undefined);
    }
    setMenuOpen(false);
  }

  return (
    <div className="flex flex-1 flex-col lg:pl-60">
      {menuOpen && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-20 bg-ink/50 lg:hidden"
          onClick={() => setMenuOpen(false)}
          type="button"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-60 flex-col overflow-y-auto border-r border-line bg-paper shadow-lg lg:flex ${menuOpen ? "flex" : "hidden"}`}
        id="admin-menu"
      >
        <div className="flex h-44 shrink-0 flex-col items-center justify-center gap-3 bg-ink px-4 text-canvas">
          <span className="flex size-20 items-center justify-center rounded-full bg-accent font-display text-3xl font-bold text-paper uppercase">
            A
          </span>
          <p className="max-w-full truncate font-semibold">Admin</p>
        </div>
        <nav aria-label="Admin" className="py-2">
          <button
            className={`${NAV_ITEM} font-bold`}
            onClick={() => show(null)}
            type="button"
          >
            Dashboard
          </button>
          {SECTIONS.map((section) => (
            <details key={section.menu} name="admin-menu">
              <summary className={`${NAV_ITEM} cursor-pointer font-bold`}>
                {section.menu}
              </summary>
              {section.items.map((item) => (
                <button
                  key={item.id}
                  aria-current={view === item.id ? "page" : undefined}
                  className={`${NAV_ITEM} pl-10 aria-[current=page]:bg-accent-soft`}
                  onClick={() => show(item.id)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </details>
          ))}
        </nav>
      </aside>

      <header>
        <div className="flex min-h-16 items-center justify-between gap-3 bg-ink px-4 text-canvas">
          <button
            aria-controls="admin-menu"
            aria-expanded={menuOpen}
            aria-label="Open menu"
            className="flex size-11 items-center justify-center lg:hidden"
            onClick={() => setMenuOpen(true)}
            type="button"
          >
            <Icon className="size-6" name="menu" />
          </button>
          <p className="font-display text-lg font-bold">{APP_NAME}</p>
          <details className="relative lg:ml-auto">
            <summary
              aria-label="Account"
              className="flex size-11 cursor-pointer list-none items-center justify-center [&::-webkit-details-marker]:hidden"
            >
              <Icon className="size-7" name="account" />
            </summary>
            <div className="absolute right-0 z-10 w-max rounded-lg border border-line bg-paper p-3 shadow-lg">
              <SignOutButton />
            </div>
          </details>
        </div>
        <div className="flex min-h-12 items-center gap-2 bg-accent-ink px-5 text-sm text-paper">
          <button
            className="min-h-11 min-w-11 text-left font-semibold"
            onClick={() => show(null)}
            type="button"
          >
            Admin
          </button>
          <span aria-hidden="true">›</span>
          <span>{viewLabel}</span>
        </div>
      </header>

      <main className="w-full flex-1 px-4 py-6 sm:px-6">
        <h1 className="sr-only">Admin dashboard</h1>
        {view === null ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {SECTIONS.map((section) => (
              <section
                key={section.title}
                className="rounded-lg border border-line bg-paper p-5 shadow-sm sm:p-8"
              >
                <h2 className="text-xl font-bold">{section.title}</h2>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  {section.items.map((item) => (
                    <button
                      key={item.id}
                      className="flex flex-col items-center gap-3 rounded bg-canvas px-3 py-7 font-display text-lg font-semibold text-accent-ink transition-colors hover:bg-accent-soft"
                      onClick={() => show(item.id)}
                      type="button"
                    >
                      <Icon className="size-16" name={item.id} />
                      {item.label}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="mx-auto max-w-5xl">
            {view === "activity" ? (
              activityOrderId === undefined ? (
                <PersonSearch
                  onSelect={setPerson}
                  onShowActivity={setActivityOrderId}
                  person={person}
                >
                  <ActivityLog onShowAll={() => show("activity")} />
                </PersonSearch>
              ) : (
                <ActivityLog
                  backLabel={person && `Back to ${person.name}'s orders`}
                  key={activityOrderId}
                  // Not `show`, which would forget the searched person.
                  onShowAll={() => setActivityOrderId(undefined)}
                  orderId={activityOrderId}
                />
              )
            ) : view === "disputes" ? (
              <DisputeList />
            ) : view === "ledger" ? (
              <LedgerView />
            ) : view === "orders" ? (
              <OrderList
                onShowActivity={(orderId) => show("activity", orderId)}
              />
            ) : view === "users" ? (
              <UserList />
            ) : view === "removals" ? (
              <RemovalReportList />
            ) : (
              <CreatorReviewList activeTab={view} onTabChange={setView} />
            )}
          </div>
        )}
      </main>

      <footer className="bg-ink px-5 py-4 text-sm text-canvas">
        {APP_NAME}
      </footer>
    </div>
  );
}
