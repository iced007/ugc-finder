import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { NeedsYouList } from "@/components/dashboard/NeedsYouList";
import { NextStepCard } from "@/components/dashboard/NextStepCard";
import { SetupSteps } from "@/components/dashboard/SetupSteps";
import { WaitingList } from "@/components/dashboard/WaitingList";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";
import { SIMULATED_PAYMENT_NOTE } from "@/lib/orderStatus";

export const instant = false;

const ORDER_PATH = "/brand/orders";

export default async function BrandPage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const home = await fetchQuery(api.dashboard.brandHome, {}, { token });

  if (home === null) {
    redirect("/dashboard");
  }

  // Read once per request so every row counts from the same moment.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const { needsYou, waiting, toRate, setup } = home;
  const hasOrders = needsYou.length + waiting.length + home.finished > 0;
  const count = needsYou.length;

  return (
    <DashboardShell role="brand">
      {!hasOrders ? (
        <SetupSteps
          steps={[
            {
              title: "Complete your profile",
              text: "Your business name, category and Facebook page.",
              done: setup.profileSaved,
              action: "Complete profile",
              href: "/brand/profile",
            },
            {
              title: "Write your first brief",
              text: "Say what you are promoting and when you need it.",
              done: setup.hasBrief,
              action: "Write a brief",
              href: "/brand/briefs/new",
            },
            {
              title: "Choose a creator",
              text: "See sample videos, then send your brief.",
              done: false,
              action: "Find creators",
              href: "/creators",
            },
          ]}
        />
      ) : (
        <div className="flex flex-col gap-6 lg:gap-8">
          <div>
            <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
              {count === 0
                ? "Nothing needs you right now"
                : `${count} ${count === 1 ? "order needs" : "orders need"} you`}
            </h1>
            <p className="text-ink-soft mt-2">
              {count === 0
                ? "We will show orders here when it is your turn."
                : "The ones with the least time come first."}
            </p>
          </div>

          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
            <div className="flex min-w-0 flex-col gap-4">
              {count > 0 ? (
                <>
                  <NextStepCard item={needsYou[0]} now={now} orderPath={ORDER_PATH} />
                  <div className={count === 1 ? "hidden lg:block" : undefined}>
                    {count > 1 ? (
                      <h2 className="mb-3 text-2xl font-bold lg:hidden">
                        {count - 1} more {count === 2 ? "needs" : "need"} you
                      </h2>
                    ) : null}
                    <NeedsYouList items={needsYou} now={now} orderPath={ORDER_PATH} />
                  </div>
                </>
              ) : null}
              <p className="text-ink-soft text-xs">{SIMULATED_PAYMENT_NOTE}</p>
            </div>

            <div className="flex flex-col gap-6">
              <WaitingList
                items={waiting}
                now={now}
                orderPath={ORDER_PATH}
                title="Waiting on creators"
              />
              {toRate ? (
                <section className="border-line bg-card rounded-(--radius-card) border p-4 sm:p-6">
                  <h2 className="text-xl font-bold break-words">Rate {toRate.otherName}</h2>
                  <p className="text-ink-soft mt-1 mb-4 text-sm">
                    {toRate.title}, <Money amount={toRate.price} />. Your rating helps other
                    brands choose.
                  </p>
                  <Button
                    className="w-full"
                    href={`${ORDER_PATH}/${toRate.orderId}#rate`}
                    size="lg"
                    variant="secondary"
                  >
                    Rate creator
                  </Button>
                </section>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
