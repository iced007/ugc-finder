"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { SignOutButton } from "@/components/auth/SignOutButton";
import { ProfileBadge } from "@/components/dashboard/ProfileBadge";

type Role = "creator" | "brand";

type NavLink = {
  href: string;
  label: string;
  // Shorter label for the phone bar.
  short?: string;
  icon: keyof typeof ICONS;
};

// 24px line icons, drawn with currentColor.
const ICONS = {
  home: "M3 10.5 12 3l9 7.5M5 9.5V20h5v-6h4v6h5V9.5",
  briefs: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  campaigns: "M4 10v4h3l7 4V6l-7 4H4ZM18 9a4 4 0 0 1 0 6",
  creators: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4",
  profile: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21a8 8 0 0 1 16 0",
  orders: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
  samples: "M4 5h16v14H4zM10 9v6l5-3z",
  earnings: "M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4zM4 7V5a1 1 0 0 1 1-1h11v3M16 13.5h1",
  more: "M5 12h.01M12 12h.01M19 12h.01",
} as const;

const LINKS: Record<Role, NavLink[]> = {
  brand: [
    { href: "/brand", label: "Home", icon: "home" },
    { href: "/brand/briefs", label: "Briefs", icon: "briefs" },
    { href: "/brand/campaigns", label: "Campaigns", icon: "campaigns" },
    { href: "/creators", label: "Find creators", short: "Creators", icon: "creators" },
    { href: "/brand/profile", label: "Profile", icon: "profile" },
  ],
  creator: [
    { href: "/creator", label: "Home", icon: "home" },
    { href: "/creator/orders", label: "Orders", icon: "orders" },
    { href: "/creator/campaigns", label: "Campaigns", icon: "campaigns" },
    { href: "/creator/samples", label: "Samples", icon: "samples" },
    { href: "/creator/earnings", label: "Earnings", icon: "earnings" },
    { href: "/creator/profile", label: "Profile", icon: "profile" },
  ],
};

// The four links in the phone bar; the rest go under More.
const BAR_HREFS: Record<Role, string[]> = {
  brand: ["/brand", "/brand/briefs", "/brand/campaigns", "/creators"],
  creator: ["/creator", "/creator/orders", "/creator/campaigns", "/creator/earnings"],
};

function Icon({ name, className }: { name: keyof typeof ICONS; className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Home matches its path only; other links also match the pages under them. */
function isActive(pathname: string, role: Role, href: string) {
  return href === `/${role}`
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function ListLink({
  link,
  role,
  pathname,
  onNavigate,
}: {
  link: NavLink;
  role: Role;
  pathname: string;
  onNavigate?: () => void;
}) {
  const active = isActive(pathname, role, link.href);

  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-(--radius-control) px-3 text-sm transition-colors ${active ? "bg-primary-soft text-primary font-semibold" : "text-ink-soft hover:bg-line/50 hover:text-ink font-medium"}`}
      href={link.href}
      onClick={onNavigate}
    >
      <Icon className="size-5 shrink-0" name={link.icon} />
      {/* The badge sits under the label so it fits the side menu's width. */}
      <span className="flex min-w-0 flex-col py-1.5">
        {link.label}
        {link.href === `/${role}/profile` ? <ProfileBadge /> : null}
      </span>
    </Link>
  );
}

/** The side menu's links, shown from 1024px. */
export function DashboardSideNav({ role }: { role: Role }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-1">
      {LINKS[role].map((link) => (
        <ListLink key={link.href} link={link} pathname={pathname} role={role} />
      ))}
    </nav>
  );
}

const BAR_ITEM =
  "flex min-h-15 flex-col items-center justify-center gap-0.5 border-t-3 px-1 text-xs transition-colors";

/** The fixed phone bar below 1024px: four links and More (the rest and Sign out). */
export function DashboardBottomNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const barLinks = LINKS[role].filter((link) => BAR_HREFS[role].includes(link.href));
  const moreLinks = LINKS[role].filter((link) => !BAR_HREFS[role].includes(link.href));
  const moreActive = moreLinks.some((link) => isActive(pathname, role, link.href));

  useEffect(() => {
    if (!open) {
      return;
    }

    panelRef.current?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;

      if (
        !panelRef.current?.contains(target) &&
        !buttonRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      {open ? (
        <div
          aria-label="More"
          className="pop-up border-line bg-paper fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex flex-col gap-1 rounded-(--radius-card) border p-3 outline-none"
          id="dashboard-more"
          ref={panelRef}
          role="dialog"
          tabIndex={-1}
        >
          {moreLinks.map((link) => (
            <ListLink
              key={link.href}
              link={link}
              onNavigate={() => setOpen(false)}
              pathname={pathname}
              role={role}
            />
          ))}
          <div className="border-line mt-2 flex justify-start border-t pt-3">
            <SignOutButton />
          </div>
        </div>
      ) : null}
      <nav
        aria-label="Dashboard"
        className="border-line bg-paper fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t pb-[env(safe-area-inset-bottom)]"
      >
        {barLinks.map((link) => {
          const active = isActive(pathname, role, link.href);

          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`${BAR_ITEM} ${active ? "border-primary text-primary font-semibold" : "text-ink-soft hover:text-ink border-transparent font-medium"}`}
              href={link.href}
              key={link.href}
            >
              <Icon className="size-[22px]" name={link.icon} />
              {link.short ?? link.label}
            </Link>
          );
        })}
        <button
          aria-controls="dashboard-more"
          aria-expanded={open}
          className={`${BAR_ITEM} ${moreActive ? "border-primary text-primary font-semibold" : "text-ink-soft hover:text-ink border-transparent font-medium"}`}
          onClick={() => setOpen((value) => !value)}
          ref={buttonRef}
          type="button"
        >
          <Icon className="size-[22px]" name="more" />
          More
        </button>
      </nav>
    </div>
  );
}
