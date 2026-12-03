import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { CampaignApplicants } from "@/components/brand/CampaignApplicants";
import { CampaignForm, CampaignList } from "@/components/brand/CampaignForm";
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
      <section aria-labelledby="new-campaign" className="mt-6">
        <h2 className="text-ink mb-4 text-lg font-semibold" id="new-campaign">
          New campaign
        </h2>
        <CampaignForm />
      </section>
      <section aria-labelledby="your-campaigns" className="mt-10">
        <h2 className="text-ink mb-4 text-lg font-semibold" id="your-campaigns">
          Your campaigns
        </h2>
        <CampaignList />
      </section>
      <section aria-labelledby="applicants" className="mt-10">
        <h2 className="text-ink mb-4 text-lg font-semibold" id="applicants">
          Applicants and invites
        </h2>
        <CampaignApplicants />
      </section>
    </DashboardShell>
  );
}
