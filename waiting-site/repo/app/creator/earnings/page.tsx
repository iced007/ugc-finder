import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { EarningsView } from "@/components/creator/EarningsView";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function CreatorEarningsPage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const user = await fetchQuery(api.users.me, {}, { token });

  if (user?.role !== "creator") {
    redirect("/dashboard");
  }

  return (
    <DashboardShell role="creator">
      <h1 className="text-2xl font-semibold">Earnings</h1>
      <EarningsView />
    </DashboardShell>
  );
}
