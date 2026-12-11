"use client";

import { useAction, useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { RankBadge } from "@/components/creator/RankBadge";
import { TrackRecord } from "@/components/creator/TrackRecord";
import {
  DirectoryFilters,
  readFilters,
} from "@/components/directory/DirectoryFilters";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Money } from "@/components/ui/Money";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { DirectoryFrame } from "@/components/directory/DirectoryFrame";
import { api } from "@/convex/_generated/api";
import { DIRECTORY_PAGE_SIZE } from "@/convex/lib/config";

type Filters = ReturnType<typeof readFilters>;

const toNumber = (value: string) => (value === "" ? undefined : Number(value));

/**
 * Signed photo URLs by profile ID, fetched in groups of DIRECTORY_PAGE_SIZE.
 * Empty until they load, so initials show first.
 */
function usePhotoUrls(profileIds: string[]) {
  const getUrls = useAction(api.creatorPhoto.getUrls);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = profileIds.join(",");

  useEffect(() => {
    if (key === "") return;
    let live = true;
    const ids = key.split(",");
    const groups: string[][] = [];
    for (let i = 0; i < ids.length; i += DIRECTORY_PAGE_SIZE) {
      groups.push(ids.slice(i, i + DIRECTORY_PAGE_SIZE));
    }
    Promise.all(groups.map((group) => getUrls({ profileIds: group })))
      .then((results) => {
        if (!live) return;
        setUrls(
          Object.fromEntries(
            results.flat().map(({ profileId, url }) => [profileId, url]),
          ),
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [getUrls, key]);

  return urls;
}

function ResultsPage({
  filters,
  page,
  onLoadMore,
}: {
  filters: Filters;
  page: number;
  onLoadMore: (() => void) | null;
}) {
  const result = useQuery(api.creators.listPublic, {
    search: filters.search || undefined,
    category: filters.category || undefined,
    platform: filters.platform || undefined,
    minPrice: toNumber(filters.minPrice),
    maxPrice: toNumber(filters.maxPrice),
    minFollowers: toNumber(filters.minFollowers),
    page,
  });
  // One getUrls call per page of cards.
  const photos = usePhotoUrls(
    result?.creators.map((creator) => creator.profileId) ?? [],
  );

  if (result === undefined) {
    return (
      <div className="col-span-full">
        <LoadingState label="Loading creators…" />
      </div>
    );
  }

  if (page === 0 && result.creators.length === 0) {
    return (
      <div className="col-span-full">
        <EmptyState
          action={
            <Button href="/creators" variant="secondary">
              Reset filters
            </Button>
          }
          title="No creators match these filters"
        />
      </div>
    );
  }

  return (
    <>
      {result.creators.map((creator) => {
        const top = [...creator.socialAccounts].sort(
          (a, b) => b.followerCount - a.followerCount,
        )[0];

        return (
          <Card
            className="min-w-0 p-5"
            href={`/creators/${creator.profileId}`}
            key={creator.profileId}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Avatar
                name={creator.displayName}
                url={photos[creator.profileId]}
              />
              <div className="min-w-0">
                <h2 className="text-lg font-bold [overflow-wrap:anywhere]">
                  {creator.handle ? `@${creator.handle}` : creator.displayName}
                </h2>
                <p className="text-ink-soft text-sm break-words capitalize">
                  {creator.categories.join(", ")}
                </p>
              </div>
            </div>
            <div className="mt-3">
              <RankBadge completedOrders={creator.completedOrders} />
            </div>
            <div className="border-line mt-3 border-t pt-3">
              <p className="text-[17px] font-semibold">
                <Money amount={creator.pricePerVideo} /> per video
              </p>
              {top ? (
                <p className="text-ink-soft text-sm">
                  <span className="capitalize">{top.platform}</span> ·{" "}
                  {top.followerCount.toLocaleString("en-US")} followers
                </p>
              ) : null}
            </div>
            <TrackRecord compact record={creator.trackRecord} />
          </Card>
        );
      })}
      {result.hasMore && onLoadMore ? (
        <Button
          className="col-span-full justify-self-center"
          onClick={onLoadMore}
          variant="secondary"
        >
          Load more
        </Button>
      ) : null}
    </>
  );
}

function Results({ filters }: { filters: Filters }) {
  const [pageCount, setPageCount] = useState(1);

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: pageCount }, (_, page) => (
        <ResultsPage
          filters={filters}
          key={page}
          onLoadMore={
            page === pageCount - 1 ? () => setPageCount(pageCount + 1) : null
          }
          page={page}
        />
      ))}
    </div>
  );
}

function Directory() {
  const searchParams = useSearchParams();

  return (
    <>
      <DirectoryFilters />
      {/* A new key goes back to the first page when the filters change. */}
      <Results
        filters={readFilters(searchParams)}
        key={searchParams.toString()}
      />
    </>
  );
}

export default function CreatorsPage() {
  return (
    <DirectoryFrame mainClassName="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
        Find creators
      </h1>
      <p className="text-ink-soft mt-2 mb-7">For your next brief or campaign.</p>
      <Suspense fallback={<LoadingState label="Loading creators…" />}>
        <Directory />
      </Suspense>
    </DirectoryFrame>
  );
}
