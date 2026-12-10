import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { DeleteProfile } from "@/components/account/DeleteProfile";
import { EmailSettings } from "@/components/account/EmailSettings";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { BrandProfileForm } from "@/components/brand/BrandProfileForm";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function BrandProfilePage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const user = await fetchQuery(api.users.me, {}, { token: accessToken ?? undefined });

  if (user?.role !== "brand") {
    redirect("/dashboard");
  }

  return (
    <DashboardShell role="brand">
      <div className="mx-auto w-full max-w-3xl">
        <BrandProfileForm />
        <EmailSettings />
        {/* The phone bar has no Sign out, so it is here below 768px. */}
        <div className="mt-8 flex justify-start md:hidden">
          <SignOutButton />
        </div>
        <DeleteProfile />
      </div>
    </DashboardShell>
  );
}
