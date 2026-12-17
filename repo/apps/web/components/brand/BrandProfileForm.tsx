"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { ChangeEvent, FormEvent, useEffect, useState } from "react";

import { Button, buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { SuccessMessage } from "@/components/ui/SuccessMessage";
import { api } from "@/convex/_generated/api";
import {
  PROFILE_IMAGE_MAX_BYTES,
  PROOF_CONTENT_TYPES,
} from "@/convex/lib/config";
import { CATEGORIES } from "@/convex/lib/validation";
import { brandProfileSchema } from "@/lib/validation/brandProfile";
import { userMessage } from "@/lib/userError";

type SavedProfile = NonNullable<
  FunctionReturnType<typeof api.brandProfiles.getMine>
>;
type FieldName =
  | "businessName"
  | "category"
  | "facebookPageUrl"
  | "instagramUrl"
  | "tiktokUrl"
  | "youtubeUrl"
  | "brandEmail"
  | "contactPhone"
  | "links";
type FormErrors = Partial<Record<FieldName, string>>;

const FIELD_NAMES: readonly FieldName[] = [
  "businessName",
  "category",
  "facebookPageUrl",
  "instagramUrl",
  "tiktokUrl",
  "youtubeUrl",
  "brandEmail",
  "contactPhone",
  "links",
];

const LINK_INPUTS = [
  {
    field: "facebookPageUrl",
    label: "Facebook page",
    placeholder: "https://facebook.com/...",
  },
  {
    field: "instagramUrl",
    label: "Instagram",
    placeholder: "https://instagram.com/...",
  },
  {
    field: "tiktokUrl",
    label: "TikTok",
    placeholder: "https://tiktok.com/@...",
  },
  {
    field: "youtubeUrl",
    label: "YouTube",
    placeholder: "https://youtube.com/@...",
  },
] as const;

type LinkField = (typeof LINK_INPUTS)[number]["field"];

const PRIVATE_NOTE = "Only the JORA team can see this.";
const cardClass =
  "border-line bg-card rounded-(--radius-card) border p-5 sm:px-8 sm:py-7";
const headingClass = "text-ink text-xl font-bold";

export function BrandProfileForm() {
  const me = useQuery(api.users.me);
  const profile = useQuery(api.brandProfiles.getMine);
  const account = useQuery(api.users.myEmail);

  if (me === undefined || profile === undefined || account === undefined) {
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

  return (
    <div className="max-w-[760px] space-y-5">
      <div className="mb-7">
        <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.02em] sm:text-[2.5rem]">
          Your brand profile
        </h1>
        <p className="text-ink-soft mt-2">
          Tell creators who you are and what you sell.
        </p>
      </div>
      {profile !== null && <LogoPicker name={profile.businessName} />}
      <BrandProfileFields
        accountEmail={account?.email ?? ""}
        profile={profile}
      />
    </div>
  );
}

/** Up to two initials of the business name, shown when there is no logo. */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

const MAX_MB = PROFILE_IMAGE_MAX_BYTES / (1024 * 1024);

function LogoPicker({ name }: { name: string }) {
  const createUpload = useAction(api.brandLogo.createUpload);
  const confirm = useAction(api.brandLogo.confirm);
  const remove = useAction(api.brandLogo.remove);
  const getUrl = useAction(api.brandLogo.getUrl);

  const [url, setUrl] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getUrl({})
      .then((result) => live && setUrl(result?.url ?? null))
      .catch(() => live && setUrl(null));
    return () => {
      live = false;
    };
  }, [getUrl, version]);

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);

    if (!(PROOF_CONTENT_TYPES as readonly string[]).includes(file.type)) {
      setError("Upload a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > PROFILE_IMAGE_MAX_BYTES) {
      setError(`Your logo must be ${MAX_MB} MB or smaller.`);
      return;
    }

    setBusy(true);
    try {
      const { key, uploadUrl } = await createUpload({
        contentType: file.type,
        sizeBytes: file.size,
      });
      const response = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type, "If-None-Match": "*" },
        body: file,
      });
      if (!response.ok) {
        throw new Error(`Upload failed with status ${response.status}`);
      }
      await confirm({ key });
      setVersion((current) => current + 1);
    } catch (caught) {
      setError(userMessage(caught, "Could not upload your logo."));
    } finally {
      setBusy(false);
    }
  }

  async function onRemove() {
    setBusy(true);
    setError(null);
    try {
      await remove({});
      setVersion((current) => current + 1);
    } catch (caught) {
      setError(userMessage(caught, "Could not remove your logo."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cardClass}>
      <h2 className={headingClass}>Logo</h2>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        {url ? (
          // A short-lived signed URL, so next/image optimisation does not apply.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt={`${name} logo`}
            className="border-line size-20 rounded-2xl border object-cover"
            src={url}
          />
        ) : (
          <span
            aria-hidden="true"
            className="bg-primary-soft text-primary flex size-20 items-center justify-center rounded-2xl text-2xl font-bold"
          >
            {initials(name)}
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <label
            className={buttonClass({
              variant: "secondary",
              size: "lg",
              className: `choice-card cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`,
            })}
          >
            {busy ? "Working…" : url ? "Change logo" : "Upload logo"}
            <input
              accept={PROOF_CONTENT_TYPES.join(",")}
              className="sr-only"
              disabled={busy}
              onChange={onPick}
              type="file"
            />
          </label>
          {url && (
            <button
              className="text-danger min-h-11 rounded-full px-4 text-sm font-semibold disabled:opacity-50"
              disabled={busy}
              onClick={() => void onRemove()}
              type="button"
            >
              Remove
            </button>
          )}
        </div>
      </div>
      <p className="text-ink-soft mt-3 text-sm">
        JPG, PNG or WebP, up to {MAX_MB} MB. Creators on your orders see it.
      </p>
      {error && (
        <p className="text-danger mt-2 text-sm" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function BrandProfileFields({
  accountEmail,
  profile,
}: {
  accountEmail: string;
  profile: SavedProfile | null;
}) {
  const upsertMine = useMutation(api.brandProfiles.upsertMine);

  const [businessName, setBusinessName] = useState(
    profile?.businessName ?? "",
  );
  const [links, setLinks] = useState<Record<LinkField, string>>({
    facebookPageUrl: profile?.facebookPageUrl ?? "",
    instagramUrl: profile?.instagramUrl ?? "",
    tiktokUrl: profile?.tiktokUrl ?? "",
    youtubeUrl: profile?.youtubeUrl ?? "",
  });
  // Pre-filled from the account email until the brand saves its own.
  const [brandEmail, setBrandEmail] = useState(
    profile?.brandEmail ?? profile?.accountEmail ?? accountEmail,
  );
  const [contactPhone, setContactPhone] = useState(profile?.contactPhone ?? "");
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
      category,
      ...links,
      brandEmail,
      contactPhone,
    });
    if (!result.success) {
      const next: FormErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (FIELD_NAMES.includes(field as FieldName)) {
          next[field as FieldName] ??= issue.message;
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
      setServerError(userMessage(error, "Could not save your profile."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      <section className={cardClass}>
        <h2 className={headingClass}>About</h2>
        <div className="mt-5 space-y-5">
          <div>
            <label
              className="text-ink text-sm font-semibold"
              htmlFor="business-name"
            >
              Business name
            </label>
            <input
              className={`mt-2 ${inputClass}`}
              id="business-name"
              onChange={(event) => setBusinessName(event.target.value)}
              placeholder="Your shop or company name"
              value={businessName}
            />
            {errors.businessName && (
              <span className="text-danger mt-1 block text-sm">
                {errors.businessName}
              </span>
            )}
          </div>
          <fieldset>
            <legend className="text-ink text-sm font-semibold">
              What you sell
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map((item) => (
                <button
                  aria-pressed={category === item}
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium capitalize ${category === item ? "border-primary bg-primary-soft text-primary font-semibold" : "border-field bg-card text-ink"}`}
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
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Business email (optional)
            </span>
            <input
              autoComplete="email"
              className={`mt-2 ${inputClass}`}
              onChange={(event) => setBrandEmail(event.target.value)}
              type="email"
              value={brandEmail}
            />
            <span className="text-ink-soft mt-1 block text-sm">
              {PRIVATE_NOTE}
            </span>
            {errors.brandEmail && (
              <span className="text-danger mt-1 block text-sm">
                {errors.brandEmail}
              </span>
            )}
          </label>
          <label className="block">
            <span className="text-ink text-sm font-semibold">
              Phone (optional)
            </span>
            <input
              autoComplete="tel"
              className={`mt-2 ${inputClass}`}
              inputMode="tel"
              onChange={(event) => setContactPhone(event.target.value)}
              placeholder="01712345678"
              type="tel"
              value={contactPhone}
            />
            <span className="text-ink-soft mt-1 block text-sm">
              {PRIVATE_NOTE}
            </span>
            {errors.contactPhone && (
              <span className="text-danger mt-1 block text-sm">
                {errors.contactPhone}
              </span>
            )}
          </label>
        </div>
      </section>

      <section className={cardClass}>
        <fieldset aria-describedby="brand-links-hint">
          <legend className={headingClass}>Social links</legend>
          <p className="text-ink-soft mt-2 text-sm" id="brand-links-hint">
            Add at least one, so creators can check you out.
          </p>
            <div className="mt-3 space-y-4">
              {LINK_INPUTS.map(({ field, label, placeholder }) => (
                <label className="block" key={field}>
                  <span className="text-ink text-sm font-medium">{label}</span>
                  <input
                    className={`mt-2 ${inputClass}`}
                    inputMode="url"
                    onChange={(event) =>
                      setLinks((current) => ({
                        ...current,
                        [field]: event.target.value,
                      }))
                    }
                    placeholder={placeholder}
                    type="url"
                    value={links[field]}
                  />
                  {errors[field] && (
                    <span className="text-danger mt-1 block text-sm">
                      {errors[field]}
                    </span>
                  )}
                </label>
              ))}
            </div>
            {errors.links && (
              <span className="text-danger mt-2 block text-sm" role="alert">
                {errors.links}
              </span>
            )}
        </fieldset>
      </section>

      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <Button
          className="w-full sm:w-auto"
          disabled={saving}
          size="lg"
          type="submit"
        >
          {saving ? "Saving…" : "Save changes"}
        </Button>
        {serverError && <p className="text-danger text-sm">{serverError}</p>}
        {saved && <SuccessMessage>Profile saved</SuccessMessage>}
      </div>
    </form>
  );
}
