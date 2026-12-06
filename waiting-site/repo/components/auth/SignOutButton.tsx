"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";

export function SignOutButton() {
  const { signOut } = useAuthActions();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setError(null);
    setPending(true);

    try {
      await signOut();
    } catch (error) {
      console.error(error);
      setError("We couldn't sign you out. Please try again.");
      setPending(false);
      return;
    }

    router.push("/");
    router.refresh();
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
