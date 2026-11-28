import { fetchQuery } from "convex/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";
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

function NewBriefLink() {
  return (
    <Link
      className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-ink px-5 text-sm font-semibold text-canvas"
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
        <div className="mt-6 flex flex-col items-center gap-4 rounded-2xl border border-line bg-paper p-8 text-center">
          <p className="text-sm text-ink-soft">No briefs yet</p>
          <NewBriefLink />
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {briefsWithOrders.map((brief) => (
            <li
              className="rounded-2xl border border-line bg-paper p-5"
              key={brief._id}
            >
              <h2 className="font-semibold break-words text-ink">
                {brief.title}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                {
                  PRODUCT_TYPES.find((type) => type.id === brief.productType)
                    ?.label
                }
                {" · Due "}
                {dateFormat.format(brief.deadline)}
              </p>
              {brief.orders.length > 0 && (
                <ul className="mt-3 space-y-2 border-t border-line pt-3">
                  {brief.orders.map((order) => (
                    <li className="text-sm break-words" key={order._id}>
                      <p className="font-medium text-ink">
                        Sent to {order.displayName} — waiting for payment
                      </p>
                      <p className="text-ink-soft">
                        {ORDER_TYPE_LABELS[order.orderType]}
                        {" · ৳"}
                        {order.price.toLocaleString("en-US")}
                      </p>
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
