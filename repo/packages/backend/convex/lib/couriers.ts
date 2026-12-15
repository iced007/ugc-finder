// Couriers, tracking stages and phone checks. Plain TypeScript, no Convex
// imports, so client code can use it. Tracking is manual: the app links to each
// courier's official page and the brand updates progress by hand.

export const COURIERS = {
  pathao: {
    label: "Pathao Courier",
    portal: "https://merchant.pathao.com/tracking",
    numberLabel: "Consignment ID",
    needsPhone: true,
    allowsLink: false,
  },
  steadfast: {
    label: "Steadfast",
    portal: "https://steadfast.com.bd/tracking",
    numberLabel: "Tracking code",
    needsPhone: false,
    allowsLink: true,
  },
  redx: {
    label: "RedX",
    portal: "https://redx.com.bd/",
    numberLabel: "Tracking ID",
    needsPhone: false,
    allowsLink: false,
  },
} as const;

export type CourierId = keyof typeof COURIERS;

export const COURIER_IDS = Object.keys(COURIERS) as CourierId[];

export const TRACKING_STAGES = [
  { id: "picked_up", label: "Picked up" },
  { id: "in_transit", label: "In transit" },
  { id: "out_for_delivery", label: "Out for delivery" },
  { id: "delivered", label: "Delivered" },
] as const;

export type TrackingStage = (typeof TRACKING_STAGES)[number]["id"];

export function stageIndex(stage: TrackingStage) {
  return TRACKING_STAGES.findIndex((s) => s.id === stage);
}

/** `01XXXXXXXXX` or `+8801XXXXXXXXX` (operator digit 3 to 9) as 11 digits, else null. */
export function normalizeBdPhone(input: string) {
  const match = input.trim().match(/^(?:\+88)?(01[3-9]\d{8})$/);

  return match?.[1] ?? null;
}

/** Letters, digits or hyphens, 1 to `maxChars` long. */
export function isTrackingNumber(input: string, maxChars: number) {
  return input.length <= maxChars && /^[A-Za-z0-9-]+$/.test(input);
}

/** An https link on steadfast.com.bd or one of its subdomains. */
export function isSteadfastLink(input: string) {
  try {
    const url = new URL(input);

    return (
      url.protocol === "https:" &&
      (url.hostname === "steadfast.com.bd" ||
        url.hostname.endsWith(".steadfast.com.bd"))
    );
  } catch {
    return false;
  }
}
