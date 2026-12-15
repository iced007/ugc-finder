"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { EmailWarning } from "@/components/account/EmailSettings";
import { SignOutButton } from "@/components/auth/SignOutButton";
import {
  DashboardBottomNav,
  DashboardSideNav,
} from "@/components/dashboard/DashboardNav";
import { NotificationBell } from "@/components/dashboard/NotificationBell";
import { Logo } from "@/components/ui/Logo";
import { api } from "@/convex/_generated/api";

type DashboardShellProps = {
  role: "creator" | "brand";
  children: ReactNode;
};

const ROLE_LABELS = { creator: "Creator", brand: "Brand" } as const;

function Brand({ role, icon }: { role: DashboardShellProps["role"]; icon?: boolean }) {
  return (
    <div className="min-w-0">
      <Link className="inline-flex min-h-11 items-center gap-2" href={`/${role}`}>
        {icon ? <Logo className="size-8" decorative variant="icon" /> : null}
        <Logo className="h-7 w-auto" />
      </Link>
      <p className="text-ink-soft text-xs font-medium">
        {ROLE_LABELS[role]} account
      </p>
    </div>
  );
}

export function DashboardShell({ role, children }: DashboardShellProps) {
  const pathname = usePathname();
  const brand = useQuery(api.brandProfiles.getMine, role === "brand" ? {} : "skip");
  const creator = useQuery(
    api.creatorProfiles.getMine,
    role === "creator" ? {} : "skip",
  );
  const name = role === "brand" ? brand?.businessName : creator?.displayName;

  return (
    <div className="bg-canvas text-ink min-h-dvh md:flex">
      <aside className="border-line bg-paper sticky top-0 hidden h-screen w-[220px] shrink-0 flex-col gap-7 overflow-y-auto border-r px-3.5 pt-7 pb-5 md:flex">
        <div className="px-3">
          <Brand role={role} />
        </div>
        <DashboardSideNav role={role} />
        <div className="border-line mt-auto flex flex-col items-start gap-1 border-t px-3 pt-4">
          {name ? (
            <p className="text-ink w-full truncate text-sm font-semibold">{name}</p>
          ) : null}
          <SignOutButton />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="border-line bg-paper border-b md:border-0 md:bg-transparent">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-2 sm:px-6 md:justify-end md:pt-5">
            <div className="md:hidden">
              <Brand icon role={role} />
            </div>
            <NotificationBell role={role} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-10 sm:px-6 sm:pt-10 md:pt-4">
          {pathname === `/${role}` || pathname === `/${role}/profile` ? (
            <EmailWarning href={`/${role}/profile#account-email`} />
          ) : null}
          {children}
        </main>
        <DashboardBottomNav role={role} />
      </div>
    </div>
  );
}
