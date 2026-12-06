import { fetchQuery } from "convex/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";
import { STATUS_LABELS, STATUS_TONES } from "@/lib/orderStatus";
import { PRODUCT_TYPES } from "@/lib/validation/brief";

export const instant = false;

// Bangladesh-first: the server's own time zone must not shift the date.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

const ORDER_TYPE_LABELS = {
  post_on_page: "Post on creator's page",
  deliver_to_brand: "Video file delivery",
  both: "Post and video file",
};

function orderLine(status: string, creator: string) {
  if (status === "awaiting_payment") {
    return `Sent to ${creator} — waiting for payment`;
  }

  if (status === "paid_in_escrow") {
    return `Paid — waiting for ${creator} to accept`;
  }

  return `${creator} — ${status.replaceAll("_", " ")}`;
}

function NewBriefLink() {
  return (
    <Link
      className="bg-ink text-canvas inline-flex min-h-11 shrink-0 items-center rounded-full px-5 text-sm font-semibold"
      href="/brand/briefs/new"
    >
      New brief
    </Link>
  );
}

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
      orders:
        (await fetchQuery(
          api.orders.listForBrief,
          { briefId: brief._id },
          { token },
        )) ?? [],
    })),
  );

  return (
    <DashboardShell role="brand">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Briefs</h1>
        {briefs.length > 0 && <NewBriefLink />}
      </div>
      {briefs.length === 0 ? (
        <div className="border-line bg-paper mt-6 flex flex-col items-center gap-4 rounded-2xl border p-8 text-center">
          <p className="text-ink-soft text-sm">No briefs yet</p>
          <NewBriefLink />
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {briefsWithOrders.map((brief) => (
            <li
              className="border-line bg-paper rounded-2xl border p-5"
              key={brief._id}
            >
              <h2 className="text-ink font-semibold break-words">
                {brief.title}
              </h2>
              <p className="text-ink-soft mt-1 text-sm">
                {
                  PRODUCT_TYPES.find((type) => type.id === brief.productType)
                    ?.label
                }
                {" · Due "}
                {dateFormat.format(brief.deadline)}
              </p>
              {brief.orders.length > 0 && (
                <ul className="border-line mt-3 space-y-2 border-t pt-3">
                  {brief.orders.map((order) => (
                    <li
                      className="flex flex-wrap items-center justify-between gap-2 text-sm break-words"
                      key={order._id}
                    >
                      <Link
                        className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-1"
                        href={`/brand/orders/${order._id}`}
                      >
                        <span>
                          <StatusChip tone={STATUS_TONES[order.status]}>
                            {STATUS_LABELS[order.status]}
                          </StatusChip>
                        </span>
                        <span className="text-ink font-medium underline-offset-2 hover:underline">
                          {orderLine(order.status, order.displayName)}
                        </span>
                        <span className="text-ink-soft">
                          {ORDER_TYPE_LABELS[order.orderType]}
                          {" · "}
                          <Money amount={order.price} />
                        </span>
                      </Link>
                      {order.status === "awaiting_payment" && (
                        <Button
                          className="shrink-0"
                          href={`/brand/orders/${order._id}`}
                        >
                          Pay now
                        </Button>
                      )}
                      {order.canRate && (
                        <Button
                          className="w-full shrink-0 break-words sm:w-auto"
                          href={`/brand/orders/${order._id}#rate`}
                          variant="secondary"
                        >
                          Rate {order.displayName}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </DashboardShell>
  );
}
