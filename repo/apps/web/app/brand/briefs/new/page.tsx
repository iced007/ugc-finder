import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { BriefForm } from "@/components/brand/BriefForm";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function NewBriefPage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const user = await fetchQuery(api.users.me, {}, { token });

  if (user?.role !== "brand") {
    redirect("/dashboard");
  }

  return (
    <DashboardShell role="brand">
      <BriefForm />
    </DashboardShell>
  );
}
