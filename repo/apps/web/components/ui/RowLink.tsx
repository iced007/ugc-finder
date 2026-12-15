import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type RowLinkProps = {
  href: ComponentProps<typeof Link>["href"];
  title: ReactNode;
  sub?: ReactNode;
  /** A status chip and any short text beside it. */
  status?: ReactNode;
  className?: string;
};

/** A whole row that is a link: brand.md, Colour rules. */
export function RowLink({ href, title, sub, status, className }: RowLinkProps) {
  return (
    <Link
      href={href}
      className={["rounded-(--radius-control) hover:bg-canvas text-ink flex min-h-11 items-center gap-3 px-3 py-3.5", className]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-snug font-semibold break-words">{title}</span>
        {sub ? <span className="text-ink-soft mt-0.5 block text-sm break-words">{sub}</span> : null}
        {status ? <span className="text-ink-soft mt-2 flex flex-wrap items-center gap-2 text-sm">{status}</span> : null}
      </span>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="text-ink-soft size-5 shrink-0"
      >
        <path d="M9 6l6 6-6 6" />
      </svg>
    </Link>
  );
}
