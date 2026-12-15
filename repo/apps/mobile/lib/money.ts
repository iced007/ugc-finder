// The website's taka format (apps/web/components/ui/Money.tsx): Bangladeshi
// grouping, whole taka only. Money is always stored as integer taka.
const FORMAT = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 });

/** "৳1,500" or "৳1,00,000". */
export function formatTaka(amount: number) {
  return `৳${FORMAT.format(amount)}`;
}
