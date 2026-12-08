"use client";

import { useClerk } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";

import { clerkAppearance } from "@/components/auth/clerkAppearance";
import { Button } from "@/components/ui/Button";
import { api } from "@/convex/_generated/api";

// Clerk's account window, without the sign-in card's 25rem width limit.
const { border, borderRadius, boxShadow } = clerkAppearance.elements.cardBox;
const accountAppearance = {
  ...clerkAppearance,
  elements: {
    ...clerkAppearance.elements,
    rootBox: {},
    cardBox: { border, borderRadius, boxShadow },
  },
};

/** Shown only once we know the signed-in account has no email. */
export function EmailWarning({ href }: { href: string }) {
  const account = useQuery(api.users.myEmail);

  if (account?.email !== null) {
    return null;
  }

  return (
    <p
      className="border-danger bg-paper text-danger mx-auto mb-6 flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 rounded-2xl border px-4 py-1 text-sm font-semibold"
      role="status"
    >
      Set an email for protection
      <Link
        className="inline-flex min-h-11 items-center underline underline-offset-4"
        href={href}
      >
        Add email
      </Link>
    </p>
  );
}

/** The account's email. Clerk's own window changes it and the password. */
export function EmailSettings() {
  const account = useQuery(api.users.myEmail);
  const { openUserProfile } = useClerk();

  if (!account) {
    return null;
  }

  return (
    <section
      className="border-line bg-card mt-6 space-y-4 rounded-(--radius-card) border p-6 break-words sm:p-8"
      id="account-email"
    >
      <h2 className="text-ink text-2xl font-bold tracking-tight">Email</h2>
      <p className="text-ink-soft text-sm leading-6">
        {account.email ? (
          <>
            Your email is <strong className="text-ink">{account.email}</strong>.
          </>
        ) : (
          "No email is set on this account."
        )}
      </p>
      <Button
        onClick={() => openUserProfile({ appearance: accountAppearance })}
        type="button"
      >
        Change email or password
      </Button>
    </section>
  );
}
