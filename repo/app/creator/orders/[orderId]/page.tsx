import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { CreatorOrderView } from "@/components/creator/CreatorOrderView";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function CreatorOrderPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const user = await fetchQuery(api.users.me, {}, { token });

  if (user?.role !== "creator") {
    redirect("/dashboard");
  }

  const { orderId } = await params;

  return (
    <DashboardShell role="creator">
      <h1 className="text-2xl font-semibold">Order</h1>
      <CreatorOrderView orderId={orderId} />
    </DashboardShell>
  );
}
