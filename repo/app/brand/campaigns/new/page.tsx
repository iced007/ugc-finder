import { fetchQuery } from "convex/nextjs";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CampaignForm } from "@/components/brand/CampaignForm";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function NewCampaignPage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const user = await fetchQuery(api.users.me, {}, { token });

  if (user?.role !== "brand") {
    redirect("/dashboard");
  }

  return (
    <DashboardShell role="brand">
      <div className="max-w-[760px]">
        <Link
          className="text-ink-soft hover:text-ink inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium"
          href="/brand/campaigns"
        >
          <svg
            aria-hidden="true"
            className="size-[18px]"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
          Campaigns
        </Link>
        <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
          New campaign
        </h1>
        <p className="text-ink-soft mt-2 mb-7">Creators apply, and you hire the ones you like.</p>
        <CampaignForm />
      </div>
    </DashboardShell>
  );
}
