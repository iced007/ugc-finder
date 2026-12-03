"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { RankBadge } from "@/components/creator/RankBadge";
import { Button } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type Suggestion = NonNullable<
  FunctionReturnType<typeof api.campaignSuggestions.listForCampaign>
>["creators"][number];

const cardClass =
  "border-line bg-card min-w-0 rounded-(--radius-card) border p-4 [overflow-wrap:anywhere]";

/**
 * Top matches for one open campaign, above its applicants. Hidden when no
 * slots are left. `renderOffer` draws 10.5's offer box for one creator.
 * `highlight` scrolls to it and rings it, for a campaign just created.
 */
export function SuggestedCreators({
  campaignId,
  highlight,
  renderOffer,
}: {
  campaignId: Id<"campaigns">;
  highlight: boolean;
  renderOffer: (
    profileId: string,
    preference: Suggestion["preferredPayModel"],
    onDone: () => void,
  ) => ReactNode;
}) {
  const result = useQuery(api.campaignSuggestions.listForCampaign, {
    campaignId,
  });
  const [inviting, setInviting] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const ready = result !== undefined && result !== null;

  useEffect(() => {
    if (highlight && ready) {
      sectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      sectionRef.current?.focus({ preventScroll: true });
    }
  }, [highlight, ready]);

  if (!ready || result.slotsLeft === 0) {
    return null;
  }

  const slots = result.slotsLeft;

  return (
    <section
      aria-label="Top matches for this campaign"
      className={`scroll-mt-24 space-y-3 rounded-(--radius-card) outline-none ${
        highlight ? "ring-primary bg-primary-soft/40 p-3 ring-2" : ""
      }`}
      ref={sectionRef}
      tabIndex={-1}
    >
      <div>
        <h4 className="font-semibold">Top matches for this campaign</h4>
        <p className="text-ink-soft text-sm">
          Inviting your top matches is the quickest way to fill your {slots}{" "}
          open {slots === 1 ? "slot" : "slots"}.
        </p>
      </div>
      {result.creators.length === 0 ? (
        <p className="bg-paper text-ink-soft rounded-2xl p-4 text-sm">
          No matches yet. Invite by profile link below.
        </p>
      ) : (
        <ul className="grid items-start gap-3 sm:grid-cols-2">
          {result.creators.map((creator, index) => (
            <li className={cardClass} key={creator.profileId}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="font-semibold">
                  <a
                    className="inline-flex min-h-11 items-center underline-offset-2 hover:underline"
                    href={`/creators/${creator.profileId}`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {creator.displayName}
                  </a>
                </h5>
                {index === 0 && <StatusChip tone="done">Best match</StatusChip>}
              </div>
              <RankBadge completedOrders={creator.completedOrders} />
              <ul aria-label="Why" className="mt-2 flex flex-wrap gap-2">
                {creator.reasons.map((reason) => (
                  <li
                    className="bg-line/40 text-ink-soft rounded-full px-3 py-1 text-xs"
                    key={reason}
                  >
                    {reason}
                  </li>
                ))}
              </ul>
              {inviting === creator.profileId ? (
                renderOffer(creator.profileId, creator.preferredPayModel, () =>
                  setInviting(null),
                )
              ) : (
                <Button
                  className="mt-3 w-full sm:w-auto"
                  onClick={() => setInviting(creator.profileId)}
                  type="button"
                >
                  Invite
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
