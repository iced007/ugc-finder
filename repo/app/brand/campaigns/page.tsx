import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { CampaignTabs } from "@/components/brand/CampaignTabs";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Button } from "@/components/ui/Button";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function CampaignsPage({
  searchParams,
}: {
  // Set by the new campaign page, so the new card opens with its matches.
  searchParams: Promise<{ created?: string }>;
}) {
  const { created } = await searchParams;
  const accessToken = await convexAuthNextjsAccessToken();
  const user = await fetchQuery(
    api.users.me,
    {},
    { token: accessToken ?? undefined },
  );

  if (user?.role !== "brand") {
    redirect("/dashboard");
  }

  return (
    <DashboardShell role="brand">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
            Campaigns
          </h1>
          <p className="text-ink-soft mt-2">
            Open a brief to many creators and hire the ones you like.
          </p>
        </div>
        <Button href="/brand/campaigns/new" size="lg">
          New campaign
        </Button>
      </div>
      <CampaignTabs createdId={created ?? null} />
    </DashboardShell>
  );
}
