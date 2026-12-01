"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import {
  DirectoryFilters,
  readFilters,
} from "@/components/directory/DirectoryFilters";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Money } from "@/components/ui/Money";
import { Header } from "@/components/landing/Header";
import { api } from "@/convex/_generated/api";

type Filters = ReturnType<typeof readFilters>;

const toNumber = (value: string) => (value === "" ? undefined : Number(value));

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

  if (result === undefined) {
    return (
      <p className="text-ink-soft col-span-full text-sm">Loading creators…</p>
    );
  }

  if (page === 0 && result.creators.length === 0) {
    return (
      <Card className="col-span-full p-6 text-center">
        <p>No creators match these filters</p>
        <Link
          className="text-accent-ink mt-2 inline-flex min-h-11 items-center font-medium underline"
          href="/creators"
        >
          Reset filters
        </Link>
      </Card>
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
            className="min-w-0 p-4"
            href={`/creators/${creator.profileId}`}
            key={creator.profileId}
          >
            <h2 className="text-lg font-semibold break-words">
              {creator.displayName}
            </h2>
            <p className="text-ink-soft text-sm capitalize">
              {creator.categories.join(", ")}
            </p>
            <p className="mt-3 font-medium">
              <Money amount={creator.pricePerVideo} /> per video
            </p>
            {top ? (
              <p className="text-ink-soft text-sm">
                <span className="capitalize">{top.platform}</span>:{" "}
                {top.followerCount.toLocaleString("en-US")} followers
              </p>
            ) : null}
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
    <div className="bg-canvas text-ink min-h-screen">
      <Header />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="mb-4 text-2xl font-bold tracking-tight">
          Find the right creators for your next campaign.
        </h1>
        <Suspense
          fallback={<p className="text-ink-soft text-sm">Loading creators…</p>}
        >
          <Directory />
        </Suspense>
      </main>
    </div>
  );
}
