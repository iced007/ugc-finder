import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { IncomingOrderList } from "@/components/creator/IncomingOrderList";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function CreatorOrdersPage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const user = await fetchQuery(api.users.me, {}, { token });

  if (user?.role !== "creator") {
    redirect("/dashboard");
  }

  return (
    <DashboardShell role="creator">
      <h1 className="text-2xl font-semibold">Orders</h1>
      <IncomingOrderList />
    </DashboardShell>
  );
}
