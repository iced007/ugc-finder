import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { HomeEarnings } from "@/components/creator/HomeEarnings";
import { OpenCampaigns } from "@/components/creator/OpenCampaigns";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { NeedsYouList } from "@/components/dashboard/NeedsYouList";
import { NextStepCard } from "@/components/dashboard/NextStepCard";
import { SetupSteps } from "@/components/dashboard/SetupSteps";
import { WaitingList } from "@/components/dashboard/WaitingList";
import { rankFor } from "@/convex/lib/ranks";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";
import { SIMULATED_PAYMENT_NOTE } from "@/lib/orderStatus";

export const instant = false;

const ORDER_PATH = "/creator/orders";

export default async function CreatorPage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const home = await fetchQuery(api.dashboard.creatorHome, {}, { token });

  if (home === null) {
    redirect("/dashboard");
  }

  const [profile, earnings, open] = await Promise.all([
    fetchQuery(api.creatorProfiles.getMine, {}, { token }),
    fetchQuery(api.earnings.getMine, {}, { token }),
    fetchQuery(api.applications.listOpen, { page: 0 }, { token }),
  ]);

  // Read once per request so every row counts from the same moment.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const { needsYou, waiting, setup } = home;
  const hasOrders = needsYou.length + waiting.length + home.finished > 0;
  const count = needsYou.length;
  const campaigns = open?.campaigns ?? [];
  const completed = profile?.completedOrders ?? 0;
  const rank = rankFor(completed);
  const toNext = rank.nextAt === undefined ? 0 : rank.nextAt - completed;
  const rankText =
    rank.nextAt === undefined
      ? `${rank.label}.`
      : `${rank.label}. ${toNext} more completed ${toNext === 1 ? "order" : "orders"} to Rank ${rank.rank + 1}.`;

  if (!hasOrders) {
    return (
      <DashboardShell role="creator">
        <div className="flex flex-col gap-6">
          <SetupSteps
            steps={[
              {
                title: "Complete your profile",
                text: "Your bio, categories, price and social accounts.",
                done: setup.profileSaved,
                action: "Complete profile",
                href: "/creator/profile",
              },
              {
                title: "Add a sample video",
                text: "Show brands what you can make.",
                done: setup.hasSample,
                action: "Add a sample",
                href: "/creator/samples",
              },
              {
                title: "Wait for review",
                text: "We check your profile before brands can see it.",
                done: setup.approved,
                action: "See your profile",
                href: "/creator/profile",
              },
            ]}
          />
          <div className="max-w-3xl">
            <OpenCampaigns campaigns={campaigns} />
          </div>
        </div>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell role="creator">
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

          {/* Phone: waiting, earnings, campaigns. Desktop: earnings, campaigns, waiting. */}
          <div className="flex flex-col gap-6">
            <div className="lg:order-last">
              <WaitingList
                items={waiting}
                now={now}
                orderPath={ORDER_PATH}
                title="Waiting on brands"
              />
            </div>
            <HomeEarnings
              paid={earnings?.paid ?? 0}
              pending={earnings?.pending ?? 0}
              rankText={rankText}
            />
            <OpenCampaigns campaigns={campaigns} />
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
