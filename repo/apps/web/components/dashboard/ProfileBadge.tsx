"use client";

import { useQuery } from "convex/react";
import Link from "next/link";

import { api } from "@/convex/_generated/api";

const LABELS = {
  incomplete: "Complete your profile",
  pending_review: "Please wait to be verified",
} as const;

// What is missing, and the page that fixes it.
const MISSING = {
  role: { label: "Choose your role", href: "/onboarding" },
  brand_profile: {
    label: "Complete your brand profile",
    href: "/brand/profile",
  },
  creator_profile: {
    label: "Complete your profile",
    href: "/creator/profile",
  },
  social_account: {
    label: "Add a social account",
    href: "/creator/profile",
  },
  sample: { label: "Add a sample video", href: "/creator/samples" },
} as const;

const BADGE =
  "inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium";

type ProfileBadgeProps = {
  /** Makes the badge its own link. Leave off when it sits inside a link. */
  linked?: boolean;
};

export function ProfileBadge({ linked = false }: ProfileBadgeProps) {
  const profile = useQuery(api.users.profileStatus);

  if (!profile || profile.status === "complete") {
    return null;
  }

  const missing =
    profile.status === "incomplete" && profile.missing
      ? MISSING[profile.missing]
      : null;
  const label = missing?.label ?? LABELS[profile.status];
  const pulse =
    profile.status === "incomplete" ? "motion-safe:animate-pulse" : "";
  const content = (
    <>
      <span
        aria-hidden="true"
        className={`bg-accent size-2 shrink-0 rounded-full ${pulse}`}
      />
      {label}
    </>
  );

  if (!linked) {
    return (
      <span aria-label={label} className={BADGE} role="img">
        {content}
      </span>
    );
  }

  return (
    <Link
      aria-label={label}
      className={`${BADGE} text-ink-soft hover:text-ink min-h-11`}
      href={
        missing?.href ??
        (profile.role ? `/${profile.role}/profile` : "/onboarding")
      }
    >
      {content}
    </Link>
  );
}
