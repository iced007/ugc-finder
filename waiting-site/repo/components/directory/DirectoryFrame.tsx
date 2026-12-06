"use client";

import { useQuery } from "convex/react";
import type { ReactNode } from "react";

import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Header } from "@/components/landing/Header";
import { api } from "@/convex/_generated/api";

type DirectoryFrameProps = {
  /** Width and padding of the page's main area for visitors. */
  mainClassName: string;
  children: ReactNode;
};

/**
 * The creator directory's frame: the brand dashboard (side menu and phone bar)
 * for a signed-in brand, the public header for everyone else.
 */
export function DirectoryFrame({ mainClassName, children }: DirectoryFrameProps) {
  const me = useQuery(api.users.me);

  if (me?.role === "brand") {
    return <DashboardShell role="brand">{children}</DashboardShell>;
  }

  return (
    <div className="bg-canvas text-ink min-h-screen">
      {/* Wait for the account before showing the header, so a brand does not see it flash. */}
      {me === undefined ? null : <Header />}
      <main className={mainClassName}>{children}</main>
    </div>
  );
}
