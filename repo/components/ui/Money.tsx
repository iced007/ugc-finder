const FORMAT = new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 });

type MoneyProps = {
  /** Amount in whole taka; any fraction is rounded away. */
  amount: number;
  className?: string;
  /** Headline money only: pops in, and again when the amount changes (motion-02.md M.8). */
  pop?: boolean;
};

export function Money({ amount, className, pop = false }: MoneyProps) {
  return (
    <span
      // A new amount remounts the span, so the pop plays again.
      key={pop ? amount : undefined}
      className={["tabular-nums", pop && "pop-num", className].filter(Boolean).join(" ")}
    >
      ৳{FORMAT.format(amount)}
    </span>
  );
}
