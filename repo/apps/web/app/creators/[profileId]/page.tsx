import { fetchAction, fetchQuery } from "convex/nextjs";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { RankBadge } from "@/components/creator/RankBadge";
import { TrackRecord } from "@/components/creator/TrackRecord";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Money } from "@/components/ui/Money";
import { EmptyState } from "@/components/ui/States";
import { DirectoryFrame } from "@/components/directory/DirectoryFrame";
import { SignedVideo } from "@/components/video/SignedVideo";
import { api } from "@/convex/_generated/api";
import { preferredPayModelLabel } from "@/lib/validation/creatorProfile";

type Props = { params: Promise<{ profileId: string }> };

// The profile is read fresh on every request (never cached, so an unapproved one
// is never shown), which makes this a blocking route.
export const instant = false;

// Cached per request, so the page and its metadata share one query.
const getCreator = cache(async (profileId: string) => {
  // The Convex client uses Math.random(), so this must wait for a request.
  await connection();
  return fetchQuery(api.creators.getPublic, { profileId });
});

function formatNumber(value: number) {
  return value.toLocaleString("en-US");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { profileId } = await params;
  const creator = await getCreator(profileId);

  if (creator === null) {
    return {};
  }

  // The root layout adds " | JORA" to the title.
  return {
    title: creator.displayName,
    description: creator.bio.slice(0, 160),
    alternates: { canonical: `/creators/${profileId}` },
  };
}

export default async function CreatorPage({ params }: Props) {
  const { profileId } = await params;
  const creator = await getCreator(profileId);

  if (creator === null) {
    notFound();
  }

  // Signed fresh on each request (the route is never cached). Sent without a
  // token, so only an approved creator's photo comes back; the Avatar falls
  // back to initials if the link has expired by the time it loads.
  const photoUrl = await fetchAction(api.creatorPhoto.getUrls, {
    profileIds: [profileId],
  })
    .then((result) => result[0]?.url ?? null)
    .catch(() => null);

  // Light colors to match the header, whatever the system theme is.
  return (
    <DirectoryFrame mainClassName="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8">
      <div className="flex flex-col gap-8 wrap-anywhere">
        <section className="flex flex-col items-start gap-4">
          <Avatar name={creator.displayName} size="lg" url={photoUrl} />
          <h1 className="text-3xl font-bold tracking-tight">
            {creator.displayName}
          </h1>
          <RankBadge completedOrders={creator.completedOrders} />
          <ul aria-label="Categories" className="flex flex-wrap gap-2">
            {creator.categories.map((category) => (
              <li
                key={category}
                className="bg-line/40 text-ink-soft rounded-full px-3 py-1 text-sm capitalize"
              >
                {category}
              </li>
            ))}
          </ul>
          <TrackRecord record={creator.trackRecord} />
          <p className="bg-primary-soft text-primary rounded-full px-3 py-1 text-sm font-medium">
            {preferredPayModelLabel(creator.preferredPayModel)}
          </p>
          <p className="text-ink-soft whitespace-pre-line">{creator.bio}</p>
          <p className="text-lg font-semibold">
            <Money amount={creator.pricePerVideo} /> per video
          </p>
          <Button
            className="w-full sm:w-auto"
            href={`/brand/hire/${profileId}`}
            size="lg"
          >
            Hire this creator
          </Button>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Social accounts</h2>
          {creator.socialAccounts.length === 0 ? (
            <EmptyState title="No social accounts yet." />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {creator.socialAccounts.map((account, index) => (
                <li key={index}>
                  <Card className="p-4">
                    <a
                      href={account.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center font-semibold capitalize underline underline-offset-4"
                    >
                      {account.platform}
                    </a>
                    <p className="text-ink-soft text-sm">
                      {formatNumber(account.followerCount)} followers ·{" "}
                      {formatNumber(account.avgViews)} average views
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Samples</h2>
          {creator.sampleIds.length === 0 ? (
            <EmptyState title="No samples yet." />
          ) : (
            <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3">
              {creator.sampleIds.map((sampleId) => (
                <li key={sampleId}>
                  <SignedVideo sampleId={sampleId} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </DirectoryFrame>
  );
}
