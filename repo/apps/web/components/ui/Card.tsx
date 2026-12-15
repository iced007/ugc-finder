import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type CardProps = {
  /** Adds the card shadow, for white cards on the cream ground. */
  raised?: boolean;
  /** Makes the whole card a link; on hover it rises 2px with a deeper shadow. */
  href?: ComponentProps<typeof Link>["href"];
  className?: string;
  children: ReactNode;
};

export function Card({ raised = false, href, className, children }: CardProps) {
  const classes = [
    "block rounded-(--radius-card) border border-line bg-card",
    raised && "shadow-(--shadow-card)",
    href &&
      "transition-[translate,box-shadow,border-color] duration-(--duration-base) ease-soft hover:border-ink/25 hover:shadow-(--shadow-raise) motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 active:duration-[80ms]",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (href !== undefined) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }
  return <div className={classes}>{children}</div>;
}
