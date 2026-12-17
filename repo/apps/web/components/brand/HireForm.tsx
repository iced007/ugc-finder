"use client";

import { useMutation } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useLayoutEffect, useState } from "react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/Button";
import { Money } from "@/components/ui/Money";
import { inputClass } from "@/components/ui/Field";
import { OFFER_REPLY_HOURS, PLATFORM_FEE_PERCENT } from "@/convex/lib/config";
import { userMessage } from "@/lib/userError";
import { parseOfferPrice } from "@/lib/validation/offer";

const ORDER_TYPES = [
  // The names the order pages use.
  {
    id: "post_on_page",
    label: "Post on creator's page",
    hint: "The creator posts it on their own page. You do not get the file.",
  },
  {
    id: "deliver_to_brand",
    label: "Video file delivery",
    hint: "The creator sends you the video file to use in your ads.",
  },
  {
    id: "both",
    label: "Post and video file",
    hint: "The creator posts it and sends you the video file too.",
  },
] as const;

type OrderType = (typeof ORDER_TYPES)[number]["id"];

type Props = {
  briefs: { _id: Id<"briefs">; title: string; price?: number }[];
  /** The creator's own price per video. */
  price: number;
  creatorName: string;
  profileId: Id<"creatorProfiles">;
};

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";
const legendClass = "text-sm font-semibold text-ink";
const optionClass =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-(--radius-card) border border-line bg-card p-4 has-checked:border-primary has-checked:bg-primary-soft";
const radioClass = "size-4 shrink-0 accent-primary";

/** The offer a brief starts from: its own price, else the creator's (NP.4). */
const startingOffer = (
  brief: Props["briefs"][number] | undefined,
  price: number,
) => String(brief?.price ?? price);

export function HireForm({ briefs, price, creatorName, profileId }: Props) {
  const create = useMutation(api.orders.create);
  const router = useRouter();

  const [briefId, setBriefId] = useState(briefs[0]?._id);
  const [offerText, setOfferText] = useState(startingOffer(briefs[0], price));
  const [offerError, setOfferError] = useState<string | null>(null);
  const [orderType, setOrderType] = useState<OrderType>("post_on_page");
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Next.js keeps hidden pages mounted, so don't come back to a pending button.
  useLayoutEffect(() => () => setSending(false), []);

  if (briefId === undefined) {
    return (
      <div
        className={`${cardClass} mt-6 flex flex-col items-center text-center`}
      >
        <Link
          className="bg-ink text-canvas inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold"
          href="/brand/briefs/new"
        >
          Write a brief first
        </Link>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (briefId === undefined) {
      return;
    }

    const parsed = parseOfferPrice(offerText);
    if (parsed.price === null) {
      setOfferError(parsed.error);
      return;
    }
    setOfferError(null);

    setServerError(null);
    setSending(true);
    try {
      await create({ briefId, profileId, orderType, price: parsed.price });
      // Stays pending until the list page replaces this form.
      router.push("/brand/briefs");
    } catch (error) {
      setServerError(userMessage(error, "Could not send your offer."));
      setSending(false);
    }
  }

  const offer = parseOfferPrice(offerText).price;
  const fee =
    offer === null ? null : Math.round((offer * PLATFORM_FEE_PERCENT) / 100);

  return (
    <form className="mt-6 space-y-6" onSubmit={handleSubmit}>
      <section className={`${cardClass} space-y-5`}>
        <fieldset>
          <legend className={legendClass}>Brief</legend>
          <div className="mt-2 space-y-2">
            {briefs.map((brief) => (
              <label className={optionClass} key={brief._id}>
                <input
                  checked={briefId === brief._id}
                  className={radioClass}
                  name="briefId"
                  onChange={() => {
                    setBriefId(brief._id);
                    setOfferText(startingOffer(brief, price));
                    setOfferError(null);
                  }}
                  type="radio"
                />
                <span className="min-w-0 text-sm break-words">
                  {brief.title}
                  {brief.price !== undefined && (
                    <span className="text-ink-soft">
                      {" "}
                      · Offer <Money amount={brief.price} />
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className={legendClass}>Order type</legend>
          <div className="mt-2 space-y-2">
            {ORDER_TYPES.map((type) => (
              <label className={optionClass} key={type.id}>
                <input
                  checked={orderType === type.id}
                  className={radioClass}
                  name="orderType"
                  onChange={() => setOrderType(type.id)}
                  type="radio"
                />
                <span className="text-sm">
                  <span className="text-ink block font-medium">
                    {type.label}
                  </span>
                  <span className="text-ink-soft block">{type.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block">
          <span className={legendClass}>Your offer (৳)</span>
          <input
            aria-describedby="offer-help"
            className={`mt-2 min-w-0 ${inputClass}`}
            inputMode="numeric"
            onChange={(event) => setOfferText(event.target.value)}
            value={offerText}
          />
          <span className="text-ink-soft mt-1 block text-sm" id="offer-help">
            {creatorName}&apos;s price: <Money amount={price} />.{" "}
            {offer !== null && offer < price
              ? "Your offer is lower, so they may counter or decline. "
              : ""}
            They have {OFFER_REPLY_HOURS} hours to accept, counter or decline.
            You pay only once you both agree.
          </span>
          {offerError && (
            <span className="text-danger mt-1 block text-sm">{offerError}</span>
          )}
        </label>
      </section>

      <section className={cardClass}>
        <h2 className={legendClass}>Estimate (the server confirms it)</h2>
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
          <dt className="text-ink-soft">Price</dt>
          <dd>{offer === null ? "–" : <Money amount={offer} />}</dd>
          <dt className="text-ink-soft">
            Platform fee ({PLATFORM_FEE_PERCENT}%)
          </dt>
          <dd>{fee === null ? "–" : <Money amount={fee} />}</dd>
        </dl>
        {offer !== null && fee !== null && (
          <p className="text-ink mt-3 text-sm font-semibold">
            Creator gets <Money amount={offer - fee} /> after JORA&apos;s fee
          </p>
        )}
      </section>

      <div className="flex flex-col items-start gap-3">
        <Button className="w-full sm:w-auto" disabled={sending} type="submit">
          {sending ? "Sending…" : "Send offer"}
        </Button>
        {serverError && (
          <p
            className="text-danger max-w-full text-sm break-words"
            role="alert"
          >
            {serverError}
          </p>
        )}
      </div>
    </form>
  );
}
