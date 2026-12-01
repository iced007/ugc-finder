import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type CardProps = {
  /** Adds the card shadow, for white cards on the cream ground. */
  raised?: boolean;
  /** Makes the whole card a link; its border darkens on hover. */
  href?: ComponentProps<typeof Link>["href"];
  className?: string;
  children: ReactNode;
};

export function Card({ raised = false, href, className, children }: CardProps) {
  const classes = [
    "block rounded-(--radius-card) border border-line bg-card",
    raised && "shadow-(--shadow-card)",
    href && "transition-colors hover:border-ink",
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
