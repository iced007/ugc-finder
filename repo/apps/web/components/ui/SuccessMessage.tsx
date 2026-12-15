import type { ReactNode } from "react";

// Success feedback: docs/v2/tasks/motion-01.md M.5. The tick draws itself
// once; under reduced motion it shows already drawn.
const TICK_PATH =
  "fill-none [stroke-dasharray:14] [stroke-dashoffset:14] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2.2] animate-[tick-draw_280ms_var(--ease-soft)_120ms_forwards]";

/** The drawn tick, in the current text colour unless `circle` is set. */
export function Tick({
  circle = false,
  className,
}: {
  circle?: boolean;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={["shrink-0", className].filter(Boolean).join(" ")}
      height="20"
      viewBox="0 0 20 20"
      width="20"
    >
      {circle && (
        <circle
          className="fill-success-soft origin-center animate-[tick-pop_260ms_var(--ease-soft)_both]"
          cx="10"
          cy="10"
          r="10"
        />
      )}
      <path
        className={`${TICK_PATH} ${circle ? "stroke-success" : "stroke-current"}`}
        d="M5.5 10.5l3 3 6-6.5"
      />
    </svg>
  );
}

/** A short confirmation after a save or send, read out by screen readers. */
export function SuccessMessage({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={[
        "text-success inline-flex animate-[msg-in_var(--duration-base)_var(--ease-soft)_both] items-center gap-2 text-sm font-medium",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      role="status"
    >
      <Tick circle />
      {children}
    </p>
  );
}
