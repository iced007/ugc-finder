"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState, useSyncExternalStore } from "react";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { api } from "@/convex/_generated/api";
import { isBrandProfileComplete } from "@/convex/lib/brandProfile";
import { CATEGORIES } from "@/convex/lib/validation";
import {
  BRIEF_TEMPLATES,
  type BriefTemplateId,
} from "@/convex/lib/briefTemplates";
import {
  BRIEF_MAX_LEAD_DAYS,
  BRIEF_MIN_LEAD_DAYS,
  BRIEF_TEXT_MAX_CHARS,
  BRIEF_TITLE_MAX_CHARS,
  DRAFT_DAYS_DEFAULT,
  DRAFT_DAYS_MAX,
  DRAFT_DAYS_MIN,
  MAX_REFERENCE_LINKS,
} from "@/convex/lib/config";
import {
  briefSchema,
  DAY_MS,
  needsDeclaredValue,
  PRODUCT_TYPES,
  type ProductType,
} from "@/lib/validation/brief";
import { userMessage } from "@/lib/userError";

type TextField = "title" | "product" | "goals" | "tone" | "requirements";

const cardClass =
  "space-y-5 rounded-(--radius-card) border border-line bg-card p-5 sm:p-8";
const labelClass = "text-sm font-semibold text-ink";

/** A local calendar date as the yyyy-mm-dd string a date input uses. */
function localDate(timestamp: number) {
  const date = new Date(timestamp);
  const pad = (part: number) => String(part).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The last moment of the chosen day in local time, or NaN if no day is chosen. */
function endOfLocalDay(value: string) {
  return new Date(`${value}T23:59:59.999`).getTime();
}

const draftDaysSchema = z
  .number({ error: "Enter a number of days." })
  .int(`Enter a whole number from ${DRAFT_DAYS_MIN} to ${DRAFT_DAYS_MAX}.`)
  .min(
    DRAFT_DAYS_MIN,
    `Enter a whole number from ${DRAFT_DAYS_MIN} to ${DRAFT_DAYS_MAX}.`,
  )
  .max(
    DRAFT_DAYS_MAX,
    `Enter a whole number from ${DRAFT_DAYS_MIN} to ${DRAFT_DAYS_MAX}.`,
  );

const subscribeToNothing = () => () => {};
const noDate = () => "";

function Required() {
  return <span className="text-ink-soft font-normal"> (Required)</span>;
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="text-danger mt-1 block text-sm">{message}</span>
  ) : null;
}

export function BriefForm() {
  const profile = useQuery(api.brandProfiles.getMine);

  if (profile === undefined) {
    return <p className="text-ink-soft text-sm">Loading…</p>;
  }

  if (!isBrandProfileComplete(profile)) {
    return (
      <section className={cardClass}>
        <p className="text-ink text-base font-semibold">
          Complete your brand profile to post a brief.
        </p>
        <Link
          className="bg-primary inline-flex min-h-11 w-full items-center justify-center rounded-full px-5 text-sm font-semibold text-white sm:w-auto"
          href="/brand/profile"
        >
          Complete profile
        </Link>
      </section>
    );
  }

  return <BriefFields />;
}

function BriefFields() {
  const create = useMutation(api.briefs.create);
  const router = useRouter();

  const [text, setText] = useState<Record<TextField, string>>({
    title: "",
    product: "",
    goals: "",
    tone: "",
    requirements: "",
  });
  const [templateId, setTemplateId] = useState<BriefTemplateId>();
  const [productType, setProductType] = useState<ProductType>("none");
  const [category, setCategory] = useState("");
  const [declaredValue, setDeclaredValue] = useState("");
  const [price, setPrice] = useState("");
  const [links, setLinks] = useState<{ id: number; url: string }[]>([]);
  const [nextLinkId, setNextLinkId] = useState(0);
  const [deadline, setDeadline] = useState("");
  const [draftDays, setDraftDays] = useState(String(DRAFT_DAYS_DEFAULT));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Empty on the server, whose time zone may differ from the browser's.
  const minDate = useSyncExternalStore(
    subscribeToNothing,
    () => localDate(Date.now() + BRIEF_MIN_LEAD_DAYS * DAY_MS),
    noDate,
  );
  // One day early, so that the end of the last day is still inside the limit.
  const maxDate = useSyncExternalStore(
    subscribeToNothing,
    () => localDate(Date.now() + (BRIEF_MAX_LEAD_DAYS - 1) * DAY_MS),
    noDate,
  );

  function chooseTemplate(id: BriefTemplateId | undefined) {
    if (id === templateId) {
      return;
    }
    const template = BRIEF_TEMPLATES.find((item) => item.id === id);
    setTemplateId(id);
    setText((current) => ({
      ...current,
      goals: template?.goals ?? "",
      tone: template?.tone ?? "",
      requirements: template?.requirements ?? "",
    }));
  }

  function parseBrief() {
    return briefSchema.safeParse({
      ...text,
      product: productType === "none" ? "" : text.product,
      referenceLinks: links.map((link) => link.url),
      deadline: endOfLocalDay(deadline),
      templateId,
      category,
      productType,
      declaredValue: needsDeclaredValue(productType)
        ? Number(declaredValue)
        : undefined,
      price: price.trim() === "" ? undefined : Number(price),
    });
  }

  /** Shows or clears one field's error when the person leaves the field. */
  function checkField(name: string) {
    const result = parseBrief();
    const issue = result.success
      ? undefined
      : result.error.issues.find((item) => item.path.join(".") === name);

    setErrors((current) => {
      const next = { ...current };
      if (issue) next[name] = issue.message;
      else delete next[name];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const result = parseBrief();
    const days = draftDaysSchema.safeParse(
      draftDays.trim() === "" ? NaN : Number(draftDays),
    );
    if (!result.success || !days.success) {
      const next: Record<string, string> = {};
      for (const issue of result.success ? [] : result.error.issues) {
        next[issue.path.join(".")] ??= issue.message;
      }
      if (!days.success) {
        next.draftDays = days.error.issues[0]?.message ?? "Check this field.";
      }
      setErrors(next);
      return;
    }
    setErrors({});

    setSaving(true);
    try {
      await create({ ...result.data, draftDays: days.data });
      // Stays pending until the list page replaces this form.
      router.push("/brand/briefs");
    } catch (error) {
      setServerError(userMessage(error, "Could not save your brief."));
      setSaving(false);
    }
  }

  function textField(name: TextField, label: string, multiline = false) {
    const props = {
      className: multiline ? `${inputClass} py-3` : inputClass,
      maxLength: multiline ? BRIEF_TEXT_MAX_CHARS : BRIEF_TITLE_MAX_CHARS,
      onBlur: () => checkField(name),
      onChange: (event: { target: { value: string } }) =>
        setText((current) => ({ ...current, [name]: event.target.value })),
      value: text[name],
    };

    return (
      <label className="block">
        <span className={labelClass}>
          {label}
          <Required />
        </span>
        {multiline ? <textarea {...props} rows={4} /> : <input {...props} />}
        <FieldError message={errors[name]} />
      </label>
    );
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      <section className={cardClass}>
        <h1 className="text-ink text-2xl font-bold tracking-tight">
          New brief
        </h1>
        <fieldset>
          <legend className={labelClass}>Template</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[
              { id: undefined, label: "Start from scratch" },
              ...BRIEF_TEMPLATES,
            ].map((item) => (
              <button
                aria-pressed={templateId === item.id}
                className={`min-h-11 rounded-full border px-4 text-sm font-medium ${templateId === item.id ? "border-primary bg-primary-soft text-primary font-semibold" : "border-line bg-card text-ink-soft"}`}
                key={item.label}
                onClick={() => chooseTemplate(item.id)}
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>
          <FieldError message={errors.templateId} />
        </fieldset>
        {textField("title", "Title")}
        {productType !== "none" && textField("product", "Product")}
        <label className="block">
          <span className={labelClass}>
            Category
            <Required />
          </span>
          <select
            className={`mt-2 min-w-0 ${inputClass}`}
            onBlur={() => checkField("category")}
            onChange={(event) => setCategory(event.target.value)}
            value={category}
          >
            <option value="">Choose a category</option>
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </option>
            ))}
          </select>
          <FieldError message={errors.category} />
        </label>
        {textField("goals", "Goals", true)}
        {textField("tone", "Tone")}
        {textField("requirements", "Requirements", true)}
      </section>

      <section className={cardClass}>
        <fieldset>
          <legend className={labelClass}>Product type</legend>
          <div className="mt-2 space-y-2">
            {PRODUCT_TYPES.map((type) => (
              <label
                className="flex min-h-11 cursor-pointer items-start gap-3 py-1"
                key={type.id}
              >
                <input
                  checked={productType === type.id}
                  className="accent-primary mt-1 size-4 shrink-0"
                  name="productType"
                  onChange={() => setProductType(type.id)}
                  type="radio"
                  value={type.id}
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
          <FieldError message={errors.productType} />
        </fieldset>
        {needsDeclaredValue(productType) && (
          <label className="block">
            <span className={labelClass}>
              Declared value (taka)
              <Required />
            </span>
            <input
              className={`mt-2 min-w-0 ${inputClass}`}
              inputMode="numeric"
              onBlur={() => checkField("declaredValue")}
              onChange={(event) => setDeclaredValue(event.target.value)}
              value={declaredValue}
            />
            <FieldError message={errors.declaredValue} />
          </label>
        )}
        <fieldset>
          <legend className={labelClass}>Reference links (optional)</legend>
          {links.map((link, index) => (
            <div key={link.id}>
              <div className="flex items-end gap-2">
                <input
                  aria-label={`Reference link ${index + 1}`}
                  className={`mt-2 min-w-0 ${inputClass}`}
                  onChange={(event) =>
                    setLinks(
                      links.map((item) =>
                        item.id === link.id
                          ? { ...item, url: event.target.value }
                          : item,
                      ),
                    )
                  }
                  placeholder="https://..."
                  type="url"
                  value={link.url}
                />
                <button
                  aria-label={`Remove reference link ${index + 1}`}
                  className="border-line text-ink-soft min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium"
                  onClick={() => {
                    setLinks(links.filter((item) => item.id !== link.id));
                    // Errors are keyed by row position, which has just shifted.
                    setErrors({});
                  }}
                  type="button"
                >
                  Remove
                </button>
              </div>
              <FieldError message={errors[`referenceLinks.${index}`]} />
            </div>
          ))}
          {links.length < MAX_REFERENCE_LINKS && (
            <button
              className="border-line text-ink-soft mt-2 min-h-11 rounded-full border px-4 text-sm font-medium"
              onClick={() => {
                setLinks([...links, { id: nextLinkId, url: "" }]);
                setNextLinkId(nextLinkId + 1);
              }}
              type="button"
            >
              Add link
            </button>
          )}
          <FieldError message={errors.referenceLinks} />
        </fieldset>
        <label className="block">
          <span className={labelClass}>
            Deadline
            <Required />
          </span>
          <input
            className={`mt-2 min-w-0 ${inputClass}`}
            max={maxDate}
            min={minDate}
            onBlur={() => checkField("deadline")}
            onChange={(event) => setDeadline(event.target.value)}
            type="date"
            value={deadline}
          />
          <FieldError message={errors.deadline} />
        </label>
        <label className="block">
          <span className={labelClass}>
            Days for the first draft
            <Required />
          </span>
          <input
            aria-describedby="draft-days-help"
            className={`mt-2 min-w-0 ${inputClass}`}
            inputMode="numeric"
            max={DRAFT_DAYS_MAX}
            min={DRAFT_DAYS_MIN}
            onChange={(event) => setDraftDays(event.target.value)}
            type="number"
            value={draftDays}
          />
          <span
            className="text-ink-soft mt-1 block text-sm"
            id="draft-days-help"
          >
            Counted from when the creator starts work.
          </span>
          <FieldError message={errors.draftDays} />
        </label>
        <label className="block">
          <span className={labelClass}>Your price (৳, optional)</span>
          <input
            aria-describedby="price-help"
            className={`mt-2 min-w-0 ${inputClass}`}
            inputMode="numeric"
            onBlur={() => checkField("price")}
            onChange={(event) => setPrice(event.target.value)}
            value={price}
          />
          <span className="text-ink-soft mt-1 block text-sm" id="price-help">
            Creators see this as your offer. Leave blank to pay each creator
            their own price.
          </span>
          <FieldError message={errors.price} />
        </label>
      </section>

      <div className="flex flex-col items-start gap-3">
        <Button className="w-full sm:w-auto" disabled={saving} type="submit">
          {saving ? "Saving…" : "Save brief"}
        </Button>
        {serverError && (
          <p className="text-danger max-w-full text-sm break-words">
            {serverError}
          </p>
        )}
      </div>
    </form>
  );
}
