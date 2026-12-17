import { fetchQuery } from "convex/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";
import { formatDate } from "@/lib/formatDate";
import {
  SIMULATED_PAYMENT_NOTE,
  STATUS_LABELS,
  STATUS_TONES,
} from "@/lib/orderStatus";

export const instant = false;

function NewBriefButton({ variant }: { variant: "primary" | "secondary" }) {
  return (
    <Button
      className="shrink-0"
      href="/brand/briefs/new"
      size="lg"
      variant={variant}
    >
      New brief
    </Button>
  );
}

const cardClass =
  "border-line bg-card relative flex flex-wrap items-center gap-x-5 gap-y-4 rounded-(--radius-card) border p-4 sm:px-6 sm:py-5";
const titleClass =
  "font-display text-ink flex min-h-11 items-center text-lg leading-snug font-bold [overflow-wrap:anywhere]";

export default async function BriefsPage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const user = await fetchQuery(api.users.me, {}, { token });

  if (user?.role !== "brand") {
    redirect("/dashboard");
  }

  const briefs = (await fetchQuery(api.briefs.listMine, {}, { token })) ?? [];
  const briefsWithOrders = await Promise.all(
    briefs.map(async (brief) => ({
      ...brief,
      // Newest offer first; the query returns them oldest first.
      orders: (
        (await fetchQuery(
          api.orders.listForBrief,
          { briefId: brief._id },
          { token },
        )) ?? []
      ).toReversed(),
    })),
  );

  // One card per order; a brief with no order yet keeps a card of its own.
  type Brief = (typeof briefsWithOrders)[number];
  const rows = briefsWithOrders.flatMap(
    (
      brief,
    ): {
      brief: Brief;
      order: Brief["orders"][number] | null;
      earlier: boolean;
    }[] =>
      brief.orders.length === 0
        ? [{ brief, order: null, earlier: false }]
        : brief.orders.map((order, index) => ({
            brief,
            order,
            // An older offer that ended without a hire.
            earlier:
              index > 0 &&
              (order.status === "declined" || order.status === "expired"),
          })),
  );
  const firstAction = rows.findIndex(
    ({ order }) => order?.action || order?.canRate,
  );

  return (
    <DashboardShell role="brand">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
          Briefs
        </h1>
        {briefs.length > 0 && (
          <NewBriefButton
            variant={firstAction === -1 ? "primary" : "secondary"}
          />
        )}
      </div>
      {briefs.length === 0 ? (
        <div className="border-line bg-card mt-6 flex flex-col items-center gap-4 rounded-(--radius-card) border p-8 text-center">
          <p className="text-ink-soft text-sm">No briefs yet</p>
          <NewBriefButton variant="primary" />
        </div>
      ) : (
        <>
          <ul className="mt-7 flex flex-col gap-3.5">
            {rows.map(({ brief, order, earlier }, index) => {
              if (order === null) {
                return (
                  <li className={cardClass} key={brief._id}>
                    <div className="min-w-0 flex-1">
                      <h2 className={titleClass}>{brief.title}</h2>
                      <p className="text-ink-soft text-sm">
                        Due {formatDate(brief.deadline)} · No orders yet
                        {brief.price !== undefined && (
                          <>
                            {" "}
                            · Offer <Money amount={brief.price} />
                          </>
                        )}
                      </p>
                    </div>
                  </li>
                );
              }

              const href = `/brand/orders/${order._id}`;
              const action = order.action
                ? { label: order.action, href }
                : order.canRate
                  ? { label: `Rate ${order.displayName}`, href: `${href}#rate` }
                  : null;

              return (
                // Without an action the title link covers the whole card.
                <li
                  className={`${cardClass} ${action ? "" : "hover:bg-canvas"} ${earlier ? "opacity-60" : ""}`}
                  key={order._id}
                >
                  <div className="min-w-0 flex-[1_1_240px]">
                    <h2>
                      <Link
                        className={`${titleClass} ${action ? "hover:bg-canvas -mx-2 w-fit max-w-full rounded-(--radius-control) px-2" : "after:absolute after:inset-0"}`}
                        href={href}
                      >
                        <span className="min-w-0">{brief.title}</span>
                      </Link>
                    </h2>
                    <p className="text-ink-soft text-sm">
                      {order.postedAt === null
                        ? `Due ${formatDate(brief.deadline)}`
                        : `Posted ${formatDate(order.postedAt)}`}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      {earlier ? (
                        <StatusChip tone="neutral">
                          Earlier offer:{" "}
                          {STATUS_LABELS[order.status].toLowerCase()}
                        </StatusChip>
                      ) : (
                        <StatusChip tone={STATUS_TONES[order.status]}>
                          {STATUS_LABELS[order.status]}
                        </StatusChip>
                      )}
                      <span className="text-[15px] break-words">
                        {order.handle ? `@${order.handle}` : order.displayName}{" "}
                        · <Money amount={order.price} />
                      </span>
                    </div>
                  </div>
                  {action ? (
                    <Button
                      className="w-full text-center break-words sm:w-auto sm:min-w-44"
                      href={action.href}
                      size="lg"
                      variant={index === firstAction ? "primary" : "secondary"}
                    >
                      {action.label}
                    </Button>
                  ) : (
                    <svg
                      aria-hidden="true"
                      className="text-ink-soft size-5 shrink-0"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-ink-soft mt-4 text-xs">{SIMULATED_PAYMENT_NOTE}</p>
        </>
      )}
    </DashboardShell>
  );
}
