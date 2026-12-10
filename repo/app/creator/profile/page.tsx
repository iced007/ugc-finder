import { fetchQuery } from "convex/nextjs";
import { redirect } from "next/navigation";

import { DeleteProfile } from "@/components/account/DeleteProfile";
import { EmailSettings } from "@/components/account/EmailSettings";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { CreatorProfileForm } from "@/components/creator/CreatorProfileForm";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

export default async function CreatorProfilePage() {
  const accessToken = await convexAuthNextjsAccessToken();
  const user = await fetchQuery(api.users.me, {}, { token: accessToken ?? undefined });

  if (user?.role !== "creator") {
    redirect("/dashboard");
  }

  return (
    <DashboardShell role="creator">
      <div className="mx-auto w-full max-w-3xl">
        <CreatorProfileForm />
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
