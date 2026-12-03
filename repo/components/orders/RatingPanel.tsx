"use client";

import { useMutation, useQuery } from "convex/react";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  ORDER_TEXT_MAX_CHARS,
  RATING_MAX,
  RATING_MIN,
} from "@/convex/lib/config";

const STARS = Array.from(
  { length: RATING_MAX - RATING_MIN + 1 },
  (_, index) => RATING_MIN + index,
);

const ratingSchema = z.object({
  stars: z
    .number({ error: "Choose a star rating." })
    .int()
    .min(RATING_MIN, "Choose a star rating.")
    .max(RATING_MAX, "Choose a star rating."),
  comment: z
    .string()
    .trim()
    .max(
      ORDER_TEXT_MAX_CHARS,
      `Keep your comment under ${ORDER_TEXT_MAX_CHARS} characters.`,
    ),
});

const starLabel = (stars: number) => `${stars} star${stars === 1 ? "" : "s"}`;

/** The thrown message without the Convex request details around it. */
function errorMessage(error: unknown, fallback: string) {
  const match =
    error instanceof Error
      ? error.message.match(/Uncaught Error: (.+?)(?:\n|\s+at |$)/)
      : null;

  return match?.[1] ?? fallback;
}

const cardClass =
  "rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";

/** The brand rates a finished order once, then sees the rating it gave. */
export function RatingPanel({ orderId }: { orderId: Id<"orders"> }) {
  const result = useQuery(api.ratings.getForOrder, { orderId });
  const rate = useMutation(api.ratings.rate);

  const [stars, setStars] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loaded = result !== undefined && result !== null;

  // The card appears after the query loads, too late for the browser's own
  // jump to #rate (the "Rate <creator>" link on the briefs list).
  useEffect(() => {
    if (loaded && window.location.hash === "#rate") {
      document.getElementById("rate")?.scrollIntoView();
    }
  }, [loaded]);

  if (!result || (!result.canRate && result.rating === null)) {
    return null;
  }

  if (result.rating !== null) {
    return (
      <section className={`${cardClass} scroll-mt-20`} id="rate">
        <h2 className="text-ink text-sm font-semibold">Your rating</h2>
        <p className="text-ink mt-2 text-sm">
          <span aria-hidden="true" className="text-accent">
            {"★".repeat(result.rating.stars)}
          </span>{" "}
          {result.rating.stars} of {RATING_MAX} stars
        </p>
        {result.rating.comment && (
          <p className="text-ink-soft mt-2 text-sm break-words whitespace-pre-line">
            {result.rating.comment}
          </p>
        )}
      </section>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = ratingSchema.safeParse({
      stars: stars ?? undefined,
      comment,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your rating.");
      return;
    }

    setBusy(true);
    try {
      await rate({
        orderId,
        stars: parsed.data.stars,
        comment: parsed.data.comment || undefined,
      });
    } catch (caught) {
      setError(errorMessage(caught, "Could not send your rating."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${cardClass} scroll-mt-20`} id="rate">
      <form className="space-y-4" noValidate onSubmit={submit}>
        <fieldset>
          <legend className="text-ink text-sm font-semibold">
            Rate this order
          </legend>
          <p className="text-ink-soft mt-1 text-sm">
            Your rating is shown on the creator&apos;s profile as part of their
            average.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {STARS.map((value) => (
              <label
                className="border-line text-ink has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-accent-ink bg-card inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-(--radius-control) border px-3 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
                key={value}
              >
                <input
                  checked={stars === value}
                  className="sr-only"
                  name="stars"
                  onChange={() => setStars(value)}
                  type="radio"
                  value={value}
                />
                <span aria-hidden="true" className="text-accent">
                  ★
                </span>
                {starLabel(value)}
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          hint="Not shown on the creator's public profile."
          label="Comment (optional)"
        >
          <textarea
            className={inputClass}
            maxLength={ORDER_TEXT_MAX_CHARS}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
            value={comment}
          />
        </Field>
        <Button className="w-full sm:w-auto" disabled={busy} type="submit">
          {busy ? "Sending…" : "Send rating"}
        </Button>
        {error && (
          <p className="text-danger text-sm break-words" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
