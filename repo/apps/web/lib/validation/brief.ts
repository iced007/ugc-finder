import { z } from "zod";

import { BRIEF_TEMPLATES } from "@/convex/lib/briefTemplates";
import {
  BRIEF_MAX_LEAD_DAYS,
  BRIEF_MIN_LEAD_DAYS,
  BRIEF_TEXT_MAX_CHARS,
  BRIEF_TITLE_MAX_CHARS,
  DECLARED_VALUE_MAX_TAKA,
  MAX_REFERENCE_LINKS,
  PRICE_MAX_TAKA,
  PRICE_MIN_TAKA,
} from "@/convex/lib/config";
import { assertHttpsUrl, CATEGORIES } from "@/convex/lib/validation";

export const DAY_MS = 24 * 60 * 60 * 1000;

export const PRODUCT_TYPES = [
  { id: "none", label: "No product", hint: "Nothing is shipped." },
  { id: "reimbursed", label: "Reimbursed", hint: "Nothing is shipped." },
  {
    id: "keep",
    label: "Creator keeps it",
    hint: "The item is part of the creator's payment and is never returned.",
  },
  {
    id: "return_required",
    label: "Return required",
    hint: "Higher-value items only. Returned only if the order is cancelled or the creator misses the deadline.",
  },
] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number]["id"];

export function needsDeclaredValue(productType: ProductType) {
  return productType === "keep" || productType === "return_required";
}

function requiredText(label: string, max: number) {
  const message = `${label} must be 1 to ${max} characters.`;

  return z.string().trim().min(1, message).max(max, message);
}

const httpsLink = z
  .string()
  .trim()
  .refine((value) => {
    try {
      assertHttpsUrl(value);
      return true;
    } catch {
      return false;
    }
  }, "Use a link that starts with https://.");

const deadlineMessage = `Deadline must be ${BRIEF_MIN_LEAD_DAYS} to ${BRIEF_MAX_LEAD_DAYS} days from now.`;
const priceMessage = `Price must be a whole number from ${PRICE_MIN_TAKA} to ${PRICE_MAX_TAKA} taka.`;
const valueMessage = `Declared value must be a whole number from 1 to ${DECLARED_VALUE_MAX_TAKA} taka.`;

export const briefSchema = z
  .object({
    title: requiredText("Title", BRIEF_TITLE_MAX_CHARS),
    // Empty is fine when nothing is shipped; the check is below.
    product: z
      .string()
      .trim()
      .max(
        BRIEF_TITLE_MAX_CHARS,
        `Product must be 1 to ${BRIEF_TITLE_MAX_CHARS} characters.`,
      ),
    tone: requiredText("Tone", BRIEF_TITLE_MAX_CHARS),
    goals: requiredText("Goals", BRIEF_TEXT_MAX_CHARS),
    requirements: requiredText("Requirements", BRIEF_TEXT_MAX_CHARS),
    referenceLinks: z
      .array(httpsLink)
      .max(
        MAX_REFERENCE_LINKS,
        `Add up to ${MAX_REFERENCE_LINKS} reference links.`,
      ),
    // An empty date input arrives as NaN, which z.number() rejects.
    deadline: z.number({ error: "Choose a deadline." }).refine((value) => {
      const lead = value - Date.now();
      return (
        lead >= BRIEF_MIN_LEAD_DAYS * DAY_MS &&
        lead <= BRIEF_MAX_LEAD_DAYS * DAY_MS
      );
    }, deadlineMessage),
    templateId: z
      .string()
      .refine(
        (id) => BRIEF_TEMPLATES.some((template) => template.id === id),
        "Unknown template.",
      )
      .optional(),
    category: z.enum(CATEGORIES, { error: "Choose a category." }),
    productType: z.enum(
      PRODUCT_TYPES.map((type) => type.id),
      { error: "Choose a product type." },
    ),
    declaredValue: z
      .number({ error: valueMessage })
      .int(valueMessage)
      .min(1, valueMessage)
      .max(DECLARED_VALUE_MAX_TAKA, valueMessage)
      .optional(),
    // The brand's starting offer; blank means each creator's own price.
    price: z
      .number({ error: priceMessage })
      .int(priceMessage)
      .min(PRICE_MIN_TAKA, priceMessage)
      .max(PRICE_MAX_TAKA, priceMessage)
      .optional(),
  })
  .superRefine((brief, ctx) => {
    if (brief.productType !== "none" && brief.product === "") {
      ctx.addIssue({
        code: "custom",
        path: ["product"],
        message: `Product must be 1 to ${BRIEF_TITLE_MAX_CHARS} characters.`,
      });
    }

    const needed = needsDeclaredValue(brief.productType);

    if (needed !== (brief.declaredValue !== undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["declaredValue"],
        message: needed
          ? valueMessage
          : "Declared value only applies to products the creator receives.",
      });
    }
  });

export type BriefInput = z.infer<typeof briefSchema>;
