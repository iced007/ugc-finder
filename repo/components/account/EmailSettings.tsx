"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/components/auth/AuthCardFields";
import { clerkAppearance } from "@/components/auth/clerkAppearance";
import { Button } from "@/components/ui/Button";
import { StatusChip } from "@/components/ui/StatusChip";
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

type SignInMethod = {
  key: string;
  mark: ReactNode;
  name: string;
  detail: string | null;
  connected: boolean;
};

/** One sign-in method: icon, name, linked email and a connected chip. */
function MethodRow({ method }: { method: SignInMethod }) {
  return (
    <li className="border-line flex min-h-11 items-center gap-3 border-t py-2.5 last:border-b">
      <span
        aria-hidden="true"
        className="bg-canvas text-ink flex size-9 flex-none items-center justify-center rounded-(--radius-control) text-base font-bold"
      >
        {method.mark}
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-ink block text-[0.9375rem]">{method.name}</span>
        {method.detail ? (
          <span className="text-ink-soft hidden truncate text-[0.8125rem] sm:block">
            {method.detail}
          </span>
        ) : null}
      </span>
      <StatusChip className="flex-none" tone={method.connected ? "done" : "neutral"}>
        {method.connected ? "Connected" : "Not connected"}
      </StatusChip>
    </li>
  );
}

/** The account's email and sign-in methods. Clerk's own window changes them. */
export function EmailSettings() {
  const account = useQuery(api.users.myEmail);
  const { openUserProfile } = useClerk();
  const { user } = useUser();

  if (!account) {
    return null;
  }

  const linked = (provider: string) =>
    user?.externalAccounts.find(
      (external) =>
        external.provider === provider &&
        external.verification?.status === "verified",
    );
  const google = linked("google");
  const facebook = linked("facebook");
  const methods: SignInMethod[] = [
    {
      key: "password",
      mark: <Icon className="size-5" name="at" />,
      name: "Email and password",
      detail: account.email,
      connected: user?.passwordEnabled ?? false,
    },
    {
      key: "google",
      mark: "G",
      name: "Google",
      detail: google?.emailAddress ?? null,
      connected: Boolean(google),
    },
    {
      key: "facebook",
      mark: "f",
      name: "Facebook",
      detail: facebook?.emailAddress ?? null,
      connected: Boolean(facebook),
    },
  ];

  return (
    <section
      className="border-line bg-card mt-6 space-y-4 rounded-(--radius-card) border p-6 break-words sm:p-8"
      id="account-email"
    >
      <h2 className="text-ink text-2xl font-bold tracking-tight">Email and sign-in</h2>
      <p className="text-ink-soft text-sm leading-6">
        {account.email ? (
          <>
            Your email is <strong className="text-ink">{account.email}</strong>.
          </>
        ) : (
          "No email is set on this account."
        )}
      </p>
      {user ? (
        <ul aria-label="Ways you can sign in">
          {methods.map((method) => (
            <MethodRow key={method.key} method={method} />
          ))}
        </ul>
      ) : null}
      <p className="text-ink-soft text-[0.8125rem] leading-5">
        This is only for signing in. Connecting Instagram for your stats is separate.
      </p>
      <Button
        className="w-full sm:w-auto"
        onClick={() => openUserProfile({ appearance: accountAppearance })}
        type="button"
      >
        <span className="sm:hidden">Manage sign-in</span>
        <span className="hidden sm:inline">Manage email, password and sign-in</span>
      </Button>
    </section>
  );
}
