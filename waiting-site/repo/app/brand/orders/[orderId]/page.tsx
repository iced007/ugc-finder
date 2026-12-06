import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { BrandOrderView } from "@/components/brand/BrandOrderView";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function BrandOrderPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const user = await fetchQuery(api.users.me, {}, { token });

  if (user?.role !== "brand") {
    redirect("/dashboard");
  }

  const { orderId } = await params;

  return (
    <DashboardShell role="brand">
      <h1 className="text-2xl font-semibold">Order</h1>
      <BrandOrderView orderId={orderId} />
    </DashboardShell>
  );
}
