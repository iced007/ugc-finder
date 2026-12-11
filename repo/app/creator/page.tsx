import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { HomeEarnings } from "@/components/creator/HomeEarnings";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { NeedsYouList } from "@/components/dashboard/NeedsYouList";
import { SetupSteps } from "@/components/dashboard/SetupSteps";
import { WaitingList } from "@/components/dashboard/WaitingList";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";
import { dueText } from "@/lib/dueText";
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

  const earnings = await fetchQuery(api.earnings.getMine, {}, { token });

  // Read once per request so every row counts from the same moment.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const { needsYou, waiting, setup } = home;
  const hasOrders = needsYou.length + waiting.length + home.finished > 0;
  const count = needsYou.length;
  // The most urgent order is first: "18 hours left" reads "Due in 18 hours."
  const due = dueText(needsYou[0]?.deadline ?? null, now);
  const dueLine = due?.endsWith(" left")
    ? `Due in ${due.replace(" left", "")}.`
    : due && `${due}.`;

  if (!hasOrders) {
    return (
      <DashboardShell role="creator">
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
      </DashboardShell>
    );
  }

  return (
    <DashboardShell role="creator">
      <div className="flex flex-col gap-6 md:gap-8">
        <div>
          <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
            {count === 0
              ? "Nothing needs you right now"
              : `${count} ${count === 1 ? "order needs" : "orders need"} you`}
          </h1>
          {count === 0 ? (
            <p className="text-ink-soft mt-2">We will show orders here when it is your turn.</p>
          ) : dueLine ? (
            <p className="text-ink-soft mt-2">{dueLine}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-6 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] md:items-start xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            {count > 0 ? (
              <NeedsYouList items={needsYou} now={now} orderPath={ORDER_PATH} />
            ) : null}
            <p className="text-ink-soft text-xs">{SIMULATED_PAYMENT_NOTE}</p>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            {earnings ? <HomeEarnings {...earnings} /> : null}
            <WaitingList
              items={waiting}
              now={now}
              orderPath={ORDER_PATH}
              title="Waiting on brands"
            />
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
