"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProfileBadge } from "@/components/dashboard/ProfileBadge";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { api } from "@/convex/_generated/api";

const NAV_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#creators", label: "Creators" },
];

const NAV_LINK = "inline-flex min-h-11 items-center px-2 text-sm font-medium text-ink-soft transition-colors hover:text-ink";

export function Header() {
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
    <header className="border-b border-line bg-canvas">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-3 sm:px-8 lg:gap-6">
        <Link className="mr-auto inline-flex min-h-11 items-center px-1" href="/">
          <Logo className="h-8 w-auto sm:h-9" />
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-4 md:flex">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} className={NAV_LINK} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        {/* Outside the menu and the desktop group, so it shows at every width. */}
        <ProfileBadge linked />
        <div className="hidden items-center gap-2 md:flex">
          <Button href={account.href} variant="ghost">
            {account.label}
          </Button>
          <Button href="/signup" arrow>
            Get started
          </Button>
        </div>

        <button
          aria-controls="phone-menu"
          aria-expanded={open}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-(--radius-control) text-ink transition-colors hover:bg-primary-soft md:hidden"
          onClick={() => setOpen((value) => !value)}
          type="button"
        >
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <svg aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" viewBox="0 0 24 24">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      <div className={open ? "border-t border-line md:hidden" : "hidden"} id="phone-menu">
        <nav aria-label="Main navigation" className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-3">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} className={NAV_LINK} href={link.href} onClick={close}>
              {link.label}
            </Link>
          ))}
          <div className="mt-2 grid gap-2">
            <Button href={account.href} onClick={close} variant="secondary">
              {account.label}
            </Button>
            <Button href="/signup" onClick={close}>
              Get started
            </Button>
          </div>
        </nav>
      </div>
    </header>
  );
}
