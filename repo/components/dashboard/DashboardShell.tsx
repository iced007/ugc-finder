"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { EmailWarning } from "@/components/account/EmailSettings";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { ProfileBadge } from "@/components/dashboard/ProfileBadge";
import { Logo } from "@/components/ui/Logo";

type DashboardShellProps = {
  role: "creator" | "brand";
  children: ReactNode;
};

const ROLE_LABELS = { creator: "Creator", brand: "Brand" } as const;

export function DashboardShell({ role, children }: DashboardShellProps) {
  const pathname = usePathname();
  const links = [
    { href: `/${role}`, label: "Dashboard" },
    { href: `/${role}/profile`, label: "Profile" },
    ...(role === "creator"
      ? [{ href: "/creator/samples", label: "Samples" }]
      : []),
    ...(role === "creator"
      ? [{ href: "/creator/orders", label: "Orders" }]
      : []),
    ...(role === "creator"
      ? [{ href: "/creator/campaigns", label: "Campaigns" }]
      : []),
    ...(role === "creator"
      ? [{ href: "/creator/earnings", label: "Earnings" }]
      : []),
    ...(role === "brand" ? [{ href: "/brand/briefs", label: "Briefs" }] : []),
    ...(role === "brand"
      ? [{ href: "/brand/campaigns", label: "Campaigns" }]
      : []),
    ...(role === "brand"
      ? [{ href: "/creators", label: "Find creators" }]
      : []),
  ];

  return (
    <div className="bg-canvas text-ink min-h-screen">
      <header className="border-line bg-paper border-b">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <Link
              className="inline-flex min-h-11 items-center gap-2"
              href={`/${role}`}
            >
              <Logo className="size-8" decorative variant="icon" />
              <Logo className="h-7 w-auto" />
            </Link>
            <p className="text-accent-ink text-xs font-medium">
              {ROLE_LABELS[role]} account
            </p>
          </div>
          <div className="flex items-start gap-1">
            <NotificationBell role={role} />
            <SignOutButton />
          </div>
        </div>
        <nav
          aria-label="Dashboard"
          className="mx-auto flex w-full max-w-5xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6"
        >
          {links.map((link) => {
            const active = pathname === link.href;

            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-(--radius-control) px-4 text-sm font-medium transition-colors ${active ? "bg-primary-soft text-primary font-semibold" : "text-ink-soft hover:bg-line/50 hover:text-ink"}`}
                href={link.href}
                key={link.href}
              >
                {link.label}
                {link.href === `/${role}/profile` ? <ProfileBadge /> : null}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {pathname === `/${role}` || pathname === `/${role}/profile` ? (
          <EmailWarning href={`/${role}/profile#account-email`} />
        ) : null}
        {children}
      </main>
    </div>
  );
}
