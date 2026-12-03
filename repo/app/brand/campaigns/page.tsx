import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { CampaignTabs } from "@/components/brand/CampaignTabs";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function CampaignsPage() {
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
      <h1 className="text-2xl font-semibold">Campaigns</h1>
      <CampaignTabs />
    </DashboardShell>
  );
}
