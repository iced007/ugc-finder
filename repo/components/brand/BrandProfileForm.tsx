"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import { CATEGORIES } from "@/convex/lib/validation";
import { brandProfileSchema } from "@/lib/validation/brandProfile";

type SavedProfile = NonNullable<
  FunctionReturnType<typeof api.brandProfiles.getMine>
>;
type FormErrors = {
  businessName?: string;
  facebookPageUrl?: string;
  category?: string;
};

export function BrandProfileForm() {
  const me = useQuery(api.users.me);
  const profile = useQuery(api.brandProfiles.getMine);

  if (me === undefined || profile === undefined) {
    return <p className="text-ink-soft text-sm">Loading your profile…</p>;
  }

  if (me?.role !== "brand") {
    return (
      <Link
        className="text-ink text-sm font-semibold underline underline-offset-4"
        href="/signin"
      >
        Sign in as a brand
      </Link>
    );
  }

  return <BrandProfileFields profile={profile} username={me.username} />;
}

function BrandProfileFields({
  profile,
  username,
}: {
  profile: SavedProfile | null;
  username?: string;
}) {
  const upsertMine = useMutation(api.brandProfiles.upsertMine);

  const [businessName, setBusinessName] = useState(
    profile?.businessName ?? username ?? "",
  );
  const [facebookPageUrl, setFacebookPageUrl] = useState(
    profile?.facebookPageUrl ?? "",
  );
  const [category, setCategory] = useState(profile?.category ?? "");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setServerError(null);

    const result = brandProfileSchema.safeParse({
      businessName,
      facebookPageUrl,
      category,
    });
    if (!result.success) {
      const next: FormErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (
          field === "businessName" ||
          field === "facebookPageUrl" ||
          field === "category"
        ) {
          next[field] ??= issue.message;
        }
      }
      setErrors(next);
      return;
    }
    setErrors({});

    setSaving(true);
    try {
      await upsertMine(result.data);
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
            Your brand profile
          </h1>
          <p className="text-ink-soft mt-2 text-sm leading-6">
            Tell creators who you are and what you sell.
          </p>
        </div>
        <div className="space-y-5">
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Business name
            </span>
            <input
              className={`mt-2 ${inputClass}`}
              onChange={(event) => setBusinessName(event.target.value)}
              value={businessName}
            />
            {errors.businessName && (
              <span className="text-danger mt-1 block text-sm">
                {errors.businessName}
              </span>
            )}
          </label>
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Facebook page link
            </span>
            <input
              className={`mt-2 ${inputClass}`}
              onChange={(event) => setFacebookPageUrl(event.target.value)}
              placeholder="https://facebook.com/..."
              type="url"
              value={facebookPageUrl}
            />
            {errors.facebookPageUrl && (
              <span className="text-danger mt-1 block text-sm">
                {errors.facebookPageUrl}
              </span>
            )}
          </label>
          <fieldset>
            <legend className="text-ink text-sm font-semibold">Category</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map((item) => (
                <button
                  aria-pressed={category === item}
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium capitalize ${category === item ? "border-primary bg-primary-soft text-primary font-semibold" : "border-line bg-card text-ink-soft"}`}
                  key={item}
                  onClick={() => setCategory(item)}
                  type="button"
                >
                  {item}
                </button>
              ))}
            </div>
            {errors.category && (
              <span className="text-danger mt-1 block text-sm">
                {errors.category}
              </span>
            )}
          </fieldset>
        </div>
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
