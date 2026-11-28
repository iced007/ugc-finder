// Plain TypeScript with no Convex imports, so the browser can import it too.

export type BriefTemplateId = "product_review" | "unboxing" | "before_after";

export const BRIEF_TEMPLATES: readonly {
  id: BriefTemplateId;
  label: string;
  goals: string;
  tone: string;
  requirements: string;
}[] = [
  {
    id: "product_review",
    label: "Product review",
    goals:
      "Show how the product is used and give an honest opinion that helps viewers decide.",
    tone: "Honest and friendly",
    requirements:
      "Show the product clearly, use it on camera and mention at least two benefits.",
  },
  {
    id: "unboxing",
    label: "Unboxing",
    goals:
      "Share the first look at the package and build interest in what is inside.",
    tone: "Excited and natural",
    requirements:
      "Start with the sealed package, show every item and give a first impression.",
  },
  {
    id: "before_after",
    label: "Before and after",
    goals: "Show the difference the product makes.",
    tone: "Clear and truthful",
    requirements:
      "Film before and after in the same light and angle. No filters or editing tricks.",
  },
];
