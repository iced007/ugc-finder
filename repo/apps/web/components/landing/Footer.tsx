import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { APP_NAME } from "@/lib/config";

type FooterLink = { label: string; href: string | null };

// href: null means the page isn't built yet. The link stays hidden until it
// gets a real address, and a column with no live links is hidden too.
const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "FAQ", href: "/faq" },
      { label: "Post a brief", href: "/signup" },
      { label: "Join as a creator", href: "/signup" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: null },
      { label: "Contact", href: null },
      { label: "Sign in", href: "/signin" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Refund policy", href: null },
    ],
  },
];

const ICON = "h-6 w-6";
const SOCIALS: { name: string; href: string | null; icon: ReactNode }[] = [
  {
    name: "Facebook",
    href: "https://www.facebook.com/share/1JYu5GM3wY/",
    icon: <path d="M14 8h2V5h-2.5C11.6 5 10.5 6.3 10.5 8.3V10H8.5v3h2v6h3v-6h2.2l.4-3h-2.6V8.6c0-.4.2-.6.5-.6Z" />,
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/jorabdofficial",
    icon: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="4.5" />
        <circle cx="12" cy="12" r="3.6" />
        <circle cx="17" cy="7" r="0.6" />
      </>
    ),
  },
  {
    name: "TikTok",
    href: null,
    icon: (
      <>
        <path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5" />
        <path d="M14 4c.4 2.4 2 4 4.5 4.3" />
      </>
    ),
  },
  {
    name: "YouTube",
    href: null,
    icon: (
      <>
        <rect x="3.5" y="6" width="17" height="12" rx="3.5" />
        <path d="M10.5 9.5v5l4.2-2.5-4.2-2.5Z" />
      </>
    ),
  },
];

const LINK =
  "inline-flex min-h-11 items-center text-sm text-canvas/72 transition-colors duration-(--duration-base) ease-(--ease-soft) hover:text-pink-light sm:min-h-0 sm:py-1";

export function Footer() {
  const columns = COLUMNS.map((c) => ({
    title: c.title,
    links: c.links.flatMap((l) => (l.href ? [{ label: l.label, href: l.href }] : [])),
  })).filter((c) => c.links.length > 0);
  const socials = SOCIALS.flatMap((s) => (s.href ? [{ ...s, href: s.href }] : []));

  return (
    // The navy focus ring doesn't show on night.
    <footer className="flex min-h-svh flex-col bg-night text-canvas [&_:focus-visible]:outline-marigold">
      <div className="mx-auto w-full max-w-6xl shrink-0 px-5 pt-10 sm:px-8 sm:pt-16 md:pt-10 md:pb-8">
        <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-12">
          <div className="flex flex-col gap-5">
            <Link className="inline-flex min-h-11 items-center self-start" href="/">
              <Logo className="h-9 w-auto sm:h-10" tone="dark" />
            </Link>
            <p className="max-w-[40ch] text-[15px] leading-6 text-canvas/78">
              JORA is where Bangladeshi brands hire creators to post on their own pages. You pay through JORA, and the
              creator is paid once the post is live.
            </p>
            {socials.length > 0 && (
              <ul className="flex gap-3">
                {socials.map((s) => (
                  <li key={s.name}>
                    <a
                      aria-label={`${APP_NAME} on ${s.name}`}
                      className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-canvas/24 text-canvas transition-colors duration-(--duration-base) ease-(--ease-soft) hover:border-pink-light hover:text-pink-light"
                      href={s.href}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <svg
                        aria-hidden="true"
                        className={ICON}
                        fill="none"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.6}
                        viewBox="0 0 24 24"
                      >
                        {s.icon}
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {/* Desktop: the copyright sits here instead of its own row, so the
                drawing below gets the height to show whole. */}
            <p className="hidden text-[13px] leading-5 text-canvas/78 md:block">© 2026 {APP_NAME}. All rights reserved.</p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-3 gap-x-4 sm:gap-8">
            {columns.map((c) => (
              <div key={c.title}>
                <h2 className="mb-3 font-display text-sm font-bold tracking-normal">{c.title}</h2>
                <ul className="flex flex-col sm:gap-1.5">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      <Link className={LINK} href={l.href}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-1.5 border-t md:hidden border-canvas/16 py-5 text-[13px] leading-5 text-canvas/78 sm:mt-12 sm:flex-row sm:justify-between sm:gap-6">
          <p>© 2026 {APP_NAME}. All rights reserved.</p>
        </div>
      </div>

      {/* Decoration only: an evening on the Buriganga. One SVG, about 27 KB
          gzipped, loaded only when the footer comes near the screen. The footer
          is at least one screen tall. Phones: the drawing fills the height left
          under the text, cropped from the top so the ground shows (at least
          140px). md and up: the drawing shows whole at the bottom, and any spare
          height is empty night sky above it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt=""
        className="block h-0 min-h-[140px] w-full grow basis-0 object-cover object-[54%_100%] sm:object-bottom md:mt-auto md:h-auto md:min-h-0 md:grow-0 md:basis-auto"
        decoding="async"
        height={456}
        loading="lazy"
        src="/footer/buriganga-night.svg"
        width={1600}
      />
    </footer>
  );
}
