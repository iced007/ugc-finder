"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProfileBadge } from "@/components/dashboard/ProfileBadge";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { api } from "@/convex/_generated/api";

const NAV_LINKS = [{ href: "/#how-it-works", label: "How it works" }];

const NAV_LINK = "inline-flex min-h-11 items-center px-2 text-sm font-medium transition-colors";

// "night" sits on the landing intro; "light" is for every other page.
const TONES = {
  light: {
    header: "border-b border-line bg-canvas",
    link: `${NAV_LINK} text-ink-soft hover:text-ink`,
    account: "secondary",
    toggle: "text-ink hover:bg-primary-soft",
    menu: "border-t border-line",
    logo: "light",
    badge: "contents",
  },
  night: {
    header: "",
    link: `${NAV_LINK} text-canvas hover:text-pink-light`,
    account: "night-outline",
    toggle: "text-canvas hover:bg-canvas/10",
    menu: "border-y border-canvas/20 bg-night",
    logo: "dark",
    // ProfileBadge is drawn for light grounds.
    badge: "contents [&_a]:text-canvas [&_a:hover]:text-pink-light [&_a_.bg-accent]:bg-marigold",
  },
} as const;

export function Header({ tone = "light" }: { tone?: keyof typeof TONES }) {
  const look = TONES[tone];
  const [open, setOpen] = useState(false);
  // Null when signed out, undefined while loading; both show "Sign in".
  const signedIn = Boolean(useQuery(api.users.profileStatus));
  const account = signedIn
    ? { href: "/dashboard", label: "Dashboard" }
    : { href: "/signin", label: "Sign in" };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);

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
        {/* Outside the menu and the desktop group, so it shows at every width. */}
        <div className={look.badge}>
          <ProfileBadge linked />
        </div>
        <div className="hidden md:block">
          <Button href={account.href} variant={look.account}>
            {account.label}
          </Button>
        </div>

        <button
          aria-controls="phone-menu"
          aria-expanded={open}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-(--radius-control) transition-colors md:hidden ${look.toggle}`}
          onClick={() => setOpen((value) => !value)}
          type="button"
        >
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <svg aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" viewBox="0 0 24 24">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      <div className={open ? `md:hidden ${look.menu}` : "hidden"} id="phone-menu">
        <nav aria-label="Main navigation" className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-3">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} className={look.link} href={link.href} onClick={close}>
              {link.label}
            </Link>
          ))}
          <div className="mt-2 grid">
            <Button href={account.href} onClick={close} variant={look.account}>
              {account.label}
            </Button>
          </div>
        </nav>
      </div>
    </header>
  );
}
