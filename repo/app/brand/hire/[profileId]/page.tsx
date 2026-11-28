import { fetchQuery } from "convex/nextjs";
import { notFound, redirect } from "next/navigation";

import { HireForm } from "@/components/brand/HireForm";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth";

export const instant = false;

type Props = { params: Promise<{ profileId: string }> };

export default async function HirePage({ params }: Props) {
  const accessToken = await convexAuthNextjsAccessToken();
  const token = accessToken ?? undefined;
  const user = await fetchQuery(api.users.me, {}, { token });

  if (user?.role !== "brand") {
    redirect("/dashboard");
  }

  const { profileId } = await params;
  const creator = await fetchQuery(api.creators.getPublic, { profileId });

  if (creator === null) {
    notFound();
  }

  const briefs = (await fetchQuery(api.briefs.listMine, {}, { token })) ?? [];

  return (
    <DashboardShell role="brand">
      <h1 className="text-2xl font-semibold break-words">
        Hire {creator.displayName}
      </h1>
      <p className="mt-1 text-sm text-ink-soft">
        ৳{creator.pricePerVideo.toLocaleString("en-US")} per video
      </p>
      <HireForm
        briefs={briefs.map(({ _id, title }) => ({ _id, title }))}
        price={creator.pricePerVideo}
        // getPublic returned a creator, so this is a real profile ID.
        profileId={profileId as Id<"creatorProfiles">}
      />
    </DashboardShell>
  );
}
