"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";

const NAV_LINKS = [{ href: "/#how-it-works", label: "How it works" }];

const NAV_LINK = "inline-flex min-h-11 items-center px-2 text-sm font-medium transition-colors";

// "night" sits on the landing intro; "light" is for every other page.
const TONES = {
  light: {
    header: "border-b border-line bg-canvas",
    link: `${NAV_LINK} text-ink-soft hover:text-ink`,
    account: "secondary",
    logo: "light",
  },
  night: {
    header: "",
    link: `${NAV_LINK} text-canvas hover:text-pink-light`,
    account: "night-outline",
    logo: "dark",
  },
} as const;

export function Header({ tone = "light" }: { tone?: keyof typeof TONES }) {
  const look = TONES[tone];
  const account = { href: "/waitlist", label: "Join the waitlist" };

  return (
    <header className={look.header}>
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-3 sm:px-8 lg:gap-6">
        <Link className="mr-auto inline-flex min-h-11 items-center px-1" href="/">
          <Logo className="h-8 w-auto sm:h-9" tone={look.logo} />
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-4 md:flex">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} className={look.link} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        {/* On phones this is the whole nav: the hero's scroll cue covers "How it works". */}
        <div>
          <Button href={account.href} variant={look.account}>
            {account.label}
          </Button>
        </div>
      </div>
    </header>
  );
}
