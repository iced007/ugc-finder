"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import {
  MAX_SOCIAL_ACCOUNTS,
  PRICE_MAX_TAKA,
  PRICE_MIN_TAKA,
} from "@/convex/lib/config";
import {
  CATEGORIES,
  PLATFORMS,
  type Category,
  type Platform,
} from "@/convex/lib/validation";
import {
  PAY_MODEL_CHOICES,
  PREFERRED_PAY_MODELS,
  creatorProfileSchema,
  type PreferredPayModel,
} from "@/lib/validation/creatorProfile";

type SocialAccount = {
  platform: Platform;
  pageUrl: string;
  followerCount: string;
  avgViews: string;
};
type FormErrors = {
  displayName?: string;
  bio?: string;
  categories?: string;
  pricePerVideo?: string;
  socialAccounts?: string;
  preferredPayModel?: string;
  socialFields: Record<number, string>;
};

const emptySocialAccount = (): SocialAccount => ({
  platform: "facebook",
  pageUrl: "",
  followerCount: "",
  avgViews: "",
});

// Empty or non-numeric text becomes NaN so Zod reports it; "12.5" stays 12.5 and fails the integer rule.
function toNumber(value: string) {
  return value.trim() === "" ? Number.NaN : Number(value);
}

function initialErrors(): FormErrors {
  return { socialFields: {} };
}

type SavedProfile = NonNullable<
  FunctionReturnType<typeof api.creatorProfiles.getMine>
>;

export function CreatorProfileForm() {
  const me = useQuery(api.users.me);
  const profile = useQuery(api.creatorProfiles.getMine);

  if (me === undefined || profile === undefined) {
    return <p className="text-ink-soft text-sm">Loading your profile…</p>;
  }

  if (me?.role !== "creator") {
    return (
      <Link
        className="text-ink text-sm font-semibold underline underline-offset-4"
        href="/signin"
      >
        Sign in as a creator
      </Link>
    );
  }

  return <ProfileFormFields profile={profile} username={me.username} />;
}

function ProfileFormFields({
  profile,
  username,
}: {
  profile: SavedProfile | null;
  username?: string;
}) {
  const upsertMine = useMutation(api.creatorProfiles.upsertMine);

  const [displayName, setDisplayName] = useState(
    profile?.displayName ?? username ?? "",
  );
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [categories, setCategories] = useState<Category[]>(
    (profile?.categories ?? []) as Category[],
  );
  const [pricePerVideo, setPricePerVideo] = useState(
    profile ? String(profile.pricePerVideo) : "",
  );
  const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>(
    (profile?.socialAccounts ?? []).map((account) => ({
      platform: account.platform as Platform,
      pageUrl: account.pageUrl,
      followerCount: String(account.followerCount),
      avgViews: String(account.avgViews),
    })),
  );
  const [preferredPayModel, setPreferredPayModel] = useState<PreferredPayModel>(
    profile?.preferredPayModel ?? "either",
  );
  const [errors, setErrors] = useState<FormErrors>(initialErrors);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  function parse() {
    const result = creatorProfileSchema.safeParse({
      displayName,
      bio,
      categories,
      pricePerVideo: toNumber(pricePerVideo),
      socialAccounts: socialAccounts.map((account) => ({
        platform: account.platform,
        pageUrl: account.pageUrl,
        followerCount: toNumber(account.followerCount),
        avgViews: toNumber(account.avgViews),
      })),
      preferredPayModel,
    });
    const nextErrors = initialErrors();

    if (result.success) {
      setErrors(nextErrors);
      return result.data;
    }

    for (const issue of result.error.issues) {
      const [field, index, sub] = issue.path;
      if (field === "socialAccounts" && typeof index === "number") {
        const label =
          sub === "pageUrl"
            ? "Page URL"
            : sub === "followerCount"
              ? "Followers"
              : sub === "avgViews"
                ? "Average views"
                : "Platform";
        const previous = nextErrors.socialFields[index];
        nextErrors.socialFields[index] =
          `${previous ? `${previous} ` : ""}${label}: ${issue.message}`;
      } else if (field === "socialAccounts") {
        nextErrors.socialAccounts = issue.message;
      } else if (
        field === "displayName" ||
        field === "bio" ||
        field === "categories" ||
        field === "pricePerVideo" ||
        field === "preferredPayModel"
      ) {
        nextErrors[field] ??= issue.message;
      }
    }
    if (Object.keys(nextErrors.socialFields).length)
      nextErrors.socialAccounts ??= "Fix the social account details below.";
    setErrors(nextErrors);
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setServerError(null);
    const data = parse();
    if (!data) return;

    setSaving(true);
    try {
      await upsertMine(data);
      setSaved(true);
    } catch (error) {
      setServerError(
        error instanceof Error ? error.message : "Could not save your profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-8" onSubmit={handleSubmit} noValidate>
      <section className="border-line bg-card rounded-(--radius-card) border p-5 sm:p-8">
        <div className="mb-6">
          <h1 className="text-ink text-2xl font-bold tracking-tight">
            Your creator profile
          </h1>
          <p className="text-ink-soft mt-2 text-sm leading-6">
            Help brands understand what you make and what it costs to work with
            you.
          </p>
        </div>
        <div className="space-y-5">
          <label className="block">
            <span className="text-ink text-sm font-semibold">Display name</span>
            <input
              className={`mt-2 ${inputClass}`}
              onChange={(event) => setDisplayName(event.target.value)}
              value={displayName}
            />
            {errors.displayName && (
              <span className="text-danger mt-1 block text-sm">
                {errors.displayName}
              </span>
            )}
          </label>
          <label className="block">
            <span className="text-ink text-sm font-semibold">Bio</span>
            <textarea
              className="border-line bg-card text-ink focus:border-accent-ink mt-2 min-h-28 w-full resize-y rounded-(--radius-control) border px-3 py-3 text-base"
              onChange={(event) => setBio(event.target.value)}
              value={bio}
            />
            {errors.bio && (
              <span className="text-danger mt-1 block text-sm">
                {errors.bio}
              </span>
            )}
          </label>
          <fieldset>
            <legend className="text-ink text-sm font-semibold">
              Categories
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map((category) => (
                <button
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium capitalize ${categories.includes(category) ? "border-primary bg-primary-soft text-primary font-semibold" : "border-line bg-card text-ink-soft"}`}
                  key={category}
                  onClick={() =>
                    setCategories((current) =>
                      current.includes(category)
                        ? current.filter((item) => item !== category)
                        : [...current, category],
                    )
                  }
                  type="button"
                >
                  {category}
                </button>
              ))}
            </div>
            {errors.categories && (
              <span className="text-danger mt-1 block text-sm">
                {errors.categories}
              </span>
            )}
          </fieldset>
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Price per video (taka)
            </span>
            <input
              className={`mt-2 ${inputClass}`}
              inputMode="numeric"
              max={PRICE_MAX_TAKA}
              min={PRICE_MIN_TAKA}
              step={1}
              onChange={(event) => setPricePerVideo(event.target.value)}
              type="number"
              value={pricePerVideo}
            />
            {errors.pricePerVideo && (
              <span className="text-danger mt-1 block text-sm">
                {errors.pricePerVideo}
              </span>
            )}
          </label>
          <fieldset>
            <legend className="text-ink text-sm font-semibold">
              How do you prefer to be paid on campaigns?
            </legend>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {PREFERRED_PAY_MODELS.map((model) => (
                <label
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-full border px-4 text-sm font-medium ${preferredPayModel === model ? "border-primary bg-primary-soft text-primary font-semibold" : "border-line bg-card text-ink-soft"}`}
                  key={model}
                >
                  <input
                    checked={preferredPayModel === model}
                    className="accent-primary size-4"
                    name="preferredPayModel"
                    onChange={() => setPreferredPayModel(model)}
                    type="radio"
                    value={model}
                  />
                  {PAY_MODEL_CHOICES[model]}
                </label>
              ))}
            </div>
            {errors.preferredPayModel && (
              <span className="text-danger mt-1 block text-sm">
                {errors.preferredPayModel}
              </span>
            )}
          </fieldset>
        </div>
      </section>

      <section className="border-line bg-card rounded-(--radius-card) border p-5 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-ink text-xl font-bold tracking-tight">
              Social accounts
            </h2>
            <p className="text-ink-soft mt-1 text-sm leading-6">
              Add up to four accounts brands can review.
            </p>
          </div>
          <button
            className="border-line min-h-11 rounded-full border px-4 text-sm font-semibold disabled:opacity-50"
            disabled={socialAccounts.length >= MAX_SOCIAL_ACCOUNTS}
            onClick={() =>
              setSocialAccounts((current) => [...current, emptySocialAccount()])
            }
            type="button"
          >
            Add account
          </button>
        </div>
        {socialAccounts.length === 0 && (
          <p className="bg-canvas text-ink-soft mt-6 rounded-2xl p-4 text-sm">
            No social accounts added yet.
          </p>
        )}
        <div className="mt-6 space-y-5">
          {socialAccounts.map((account, index) => (
            <div
              className="border-line rounded-(--radius-card) border p-4 sm:p-5"
              key={`${index}-${account.platform}`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-ink font-semibold">Account {index + 1}</h3>
                <button
                  className="text-danger text-sm font-semibold"
                  onClick={() =>
                    setSocialAccounts((current) =>
                      current.filter(
                        (_, accountIndex) => accountIndex !== index,
                      ),
                    )
                  }
                  type="button"
                >
                  Remove
                </button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-ink text-sm font-semibold">
                    Platform
                  </span>
                  <select
                    className={`mt-2 capitalize ${inputClass}`}
                    onChange={(event) =>
                      setSocialAccounts((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? {
                                ...item,
                                platform: event.target.value as Platform,
                              }
                            : item,
                        ),
                      )
                    }
                    value={account.platform}
                  >
                    {PLATFORMS.map((platform) => (
                      <option key={platform} value={platform}>
                        {platform}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-ink text-sm font-semibold">
                    Page URL
                  </span>
                  <input
                    className={`mt-2 ${inputClass}`}
                    onChange={(event) =>
                      setSocialAccounts((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, pageUrl: event.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="https://..."
                    type="url"
                    value={account.pageUrl}
                  />
                </label>
                <label className="block">
                  <span className="text-ink text-sm font-semibold">
                    Followers
                  </span>
                  <input
                    className={`mt-2 ${inputClass}`}
                    inputMode="numeric"
                    onChange={(event) =>
                      setSocialAccounts((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, followerCount: event.target.value }
                            : item,
                        ),
                      )
                    }
                    type="number"
                    value={account.followerCount}
                  />
                </label>
                <label className="block">
                  <span className="text-ink text-sm font-semibold">
                    Average views
                  </span>
                  <input
                    className={`mt-2 ${inputClass}`}
                    inputMode="numeric"
                    onChange={(event) =>
                      setSocialAccounts((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, avgViews: event.target.value }
                            : item,
                        ),
                      )
                    }
                    type="number"
                    value={account.avgViews}
                  />
                </label>
              </div>
              {errors.socialFields[index] && (
                <p className="text-danger mt-3 text-sm">
                  {errors.socialFields[index]}
                </p>
              )}
            </div>
          ))}
        </div>
        {errors.socialAccounts && (
          <p className="text-danger mt-3 text-sm">{errors.socialAccounts}</p>
        )}
      </section>

      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <Button className="w-full sm:w-auto" disabled={saving} type="submit">
          {saving ? "Saving…" : "Save profile"}
        </Button>
        {serverError && <p className="text-danger text-sm">{serverError}</p>}
        {saved && (
          <p className="text-accent-ink text-sm font-medium">
            Profile saved successfully.
          </p>
        )}
      </div>
    </form>
  );
}
