const FORMAT = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 });

type MoneyProps = {
  /** Amount in whole taka; any fraction is rounded away. */
  amount: number;
  className?: string;
};

export function Money({ amount, className }: MoneyProps) {
  return <span className={["tabular-nums", className].filter(Boolean).join(" ")}>৳{FORMAT.format(amount)}</span>;
}
