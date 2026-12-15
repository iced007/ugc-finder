"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { inputClass } from "@/components/ui/Field";
import {
  FOLLOWER_FILTER_OPTIONS,
  PRICE_FILTER_BANDS,
} from "@/convex/lib/config";
import { CATEGORIES, PLATFORMS } from "@/convex/lib/validation";

const DEBOUNCE_MS = 300;
const LABEL_CLASS = "block text-[15px] font-semibold";
const FIELD_CLASS = `mt-2 min-h-12 font-normal ${inputClass}`;
const SELECTS = [
  { name: "category", label: "Category", options: CATEGORIES },
  { name: "platform", label: "Platform", options: PLATFORMS },
] as const;
const PRICE_CHIPS = [{ label: "Any" }, ...PRICE_FILTER_BANDS];

/** Reads the filters from a URL query string, dropping values that are not valid. */
export function readFilters(params: URLSearchParams) {
  const digits = (name: string) => (params.get(name) ?? "").replace(/\D/g, "");

  return {
    search: params.get("search") ?? "",
    category:
      CATEGORIES.find((value) => value === params.get("category")) ?? "",
    platform: PLATFORMS.find((value) => value === params.get("platform")) ?? "",
    minPrice: digits("minPrice"),
    maxPrice: digits("maxPrice"),
    minFollowers: digits("minFollowers"),
  };
}

export function DirectoryFilters() {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  const [draft, setDraft] = useState(() => readFilters(searchParams));
  const [seenQuery, setSeenQuery] = useState(urlQuery);
  const timer = useRef<number | undefined>(undefined);

  // The URL can change from outside the form (reset link, back button).
  if (urlQuery !== seenQuery) {
    setSeenQuery(urlQuery);
    setDraft(readFilters(searchParams));
  }

  // Drops a pending write when the URL changes or the page is left.
  useEffect(() => () => window.clearTimeout(timer.current), [urlQuery]);

  function update(changes: Partial<typeof draft>) {
    const params = new URLSearchParams(
      Object.entries({ ...draft, ...changes }).filter(
        ([, entry]) => entry !== "",
      ),
    );
    setDraft(readFilters(params));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        query ? `/creators?${query}` : "/creators",
      );
    }, DEBOUNCE_MS);
  }

  // A follower count typed into an old link stays visible as its own choice.
  const followers: number[] = [...FOLLOWER_FILTER_OPTIONS];
  if (draft.minFollowers && !followers.includes(Number(draft.minFollowers))) {
    followers.push(Number(draft.minFollowers));
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => event.preventDefault()}
      role="search"
    >
      <label className={LABEL_CLASS}>
        Search by name
        <input
          className={FIELD_CLASS}
          maxLength={100}
          onChange={(event) => update({ search: event.target.value })}
          type="search"
          value={draft.search}
        />
      </label>
      <div className="grid gap-3.5 sm:grid-cols-3">
        {SELECTS.map(({ name, label, options }) => (
          <label className={LABEL_CLASS} key={name}>
            {label}
            <select
              className={`${FIELD_CLASS} capitalize`}
              onChange={(event) => update({ [name]: event.target.value })}
              value={draft[name]}
            >
              <option value="">Any</option>
              {options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className={LABEL_CLASS}>
          Followers
          <select
            className={FIELD_CLASS}
            onChange={(event) => update({ minFollowers: event.target.value })}
            value={draft.minFollowers}
          >
            <option value="">Any</option>
            {followers.map((count) => (
              <option key={count} value={count}>
                {count.toLocaleString("en-US")}+
              </option>
            ))}
          </select>
        </label>
      </div>
      <div aria-labelledby="price-filter-label" role="group">
        <span className={LABEL_CLASS} id="price-filter-label">
          Price per video
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRICE_CHIPS.map((band) => {
            const minPrice = "min" in band ? String(band.min ?? "") : "";
            const maxPrice = "max" in band ? String(band.max ?? "") : "";
            const pressed =
              draft.minPrice === minPrice && draft.maxPrice === maxPrice;

            return (
              <button
                aria-pressed={pressed}
                className={`min-h-11 rounded-full border px-4 text-[15px] font-medium ${pressed ? "border-primary bg-primary text-white" : "border-field bg-card text-ink hover:border-ink"}`}
                key={band.label}
                onClick={() => update({ minPrice, maxPrice })}
                type="button"
              >
                {band.label}
              </button>
            );
          })}
        </div>
      </div>
    </form>
  );
}
