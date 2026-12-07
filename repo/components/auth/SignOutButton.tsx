"use client";

import { useClerk } from "@clerk/nextjs";
import { useState } from "react";

import { Button } from "@/components/ui/Button";

export function SignOutButton() {
  const { signOut } = useClerk();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setError(null);
    setPending(true);

    try {
      await signOut({ redirectUrl: "/" });
    } catch (error) {
      console.error(error);
      setError("We couldn't sign you out. Please try again.");
      setPending(false);
      return;
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        disabled={pending}
        onClick={handleSignOut}
        type="button"
        variant="ghost"
      >
        {pending ? "Signing out…" : "Sign out"}
      </Button>
      {error ? (
        <p className="text-danger text-sm font-medium" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
