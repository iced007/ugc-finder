"use client";

import { useQuery } from "convex/react";
import { useState } from "react";

import { ActivityLog } from "@/components/admin/ActivityLog";
import {
  CreatorReviewList,
  type ReviewTab,
} from "@/components/admin/CreatorReviewList";
import { DisputeList } from "@/components/admin/DisputeList";
import { LedgerView } from "@/components/admin/LedgerView";
import { OrderList } from "@/components/admin/OrderList";
import { PayoutQueue } from "@/components/admin/PayoutQueue";
import { type Person, PersonSearch } from "@/components/admin/PersonSearch";
import { RemovalReportList } from "@/components/admin/RemovalReportList";
import { UserList } from "@/components/admin/UserList";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { Logo } from "@/components/ui/Logo";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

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
  payouts: "M3 7h15v12H3zM18 11h3v4h-3M7 7V4h11v3",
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
  | "payouts"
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
      { id: "removals", label: "Post reports" },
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
    items: [
      { id: "ledger", label: "Ledger" },
      { id: "payouts", label: "Payouts" },
    ],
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
  // Open withdrawal requests; shown as a count next to "Payouts".
  const payouts = useQuery(api.payouts.listRequested);
  const openPayouts = payouts?.length ?? 0;

  function countFor(id: View) {
    return id === "payouts" && openPayouts > 0 ? (
      <span className="bg-pending-soft text-pending ml-auto rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums">
        {openPayouts}
        <span className="sr-only"> open</span>
      </span>
    ) : null;
  }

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
          className="bg-ink/50 fixed inset-0 z-20 lg:hidden"
          onClick={() => setMenuOpen(false)}
          type="button"
        />
      )}
      <aside
        className={`border-line bg-card fixed inset-y-0 left-0 z-30 w-60 flex-col overflow-y-auto border-r shadow-lg lg:flex ${menuOpen ? "flex" : "hidden"}`}
        id="admin-menu"
      >
        <div className="bg-ink text-canvas flex h-44 shrink-0 flex-col items-center justify-center gap-3 px-4">
          <span className="bg-accent font-display text-paper flex size-20 items-center justify-center rounded-full text-3xl font-bold uppercase">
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
                  className={`${NAV_ITEM} aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary pl-10`}
                  onClick={() => show(item.id)}
                  type="button"
                >
                  {item.label}
                  {countFor(item.id)}
                </button>
              ))}
            </details>
          ))}
        </nav>
      </aside>

      <header>
        <div className="bg-ink text-canvas flex min-h-16 items-center justify-between gap-3 px-4">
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
          <Logo className="h-9 w-auto" tone="dark" />
          <details className="relative lg:ml-auto">
            <summary
              aria-label="Account"
              className="flex size-11 cursor-pointer list-none items-center justify-center [&::-webkit-details-marker]:hidden"
            >
              <Icon className="size-7" name="account" />
            </summary>
            <div className="border-line bg-card absolute right-0 z-10 w-max rounded-(--radius-card) border p-3 shadow-lg">
              <SignOutButton />
            </div>
          </details>
        </div>
        <div className="bg-accent-ink text-paper flex min-h-12 items-center gap-2 px-5 text-sm">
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
                className="border-line bg-card rounded-(--radius-card) border p-5 shadow-sm sm:p-8"
              >
                <h2 className="text-xl font-bold">{section.title}</h2>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  {section.items.map((item) => (
                    <button
                      key={item.id}
                      className="bg-canvas font-display text-accent-ink hover:bg-accent-soft flex flex-col items-center gap-3 rounded px-3 py-7 text-lg font-semibold transition-colors"
                      onClick={() => show(item.id)}
                      type="button"
                    >
                      <Icon className="size-16" name={item.id} />
                      <span className="flex items-center gap-2">
                        {item.label}
                        {countFor(item.id)}
                      </span>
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
            ) : view === "payouts" ? (
              <PayoutQueue />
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

      <footer className="bg-ink px-5 py-4">
        <Logo className="h-8 w-auto" tone="dark" />
      </footer>
    </div>
  );
}
