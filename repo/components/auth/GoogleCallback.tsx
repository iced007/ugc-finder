"use client";

import { useOauth } from "@convex-dev/auth/methods/google/react";
import { useConvexAuth } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

function flowMessage(error: string) {
  switch (error) {
    case "ACCESS_DENIED":
      return "Google sign-in was cancelled.";
    case "EXPIRED":
    case "INVALID_FLOW":
      return "That took too long. Try again.";
    default:
      return "Google sign-in didn't work. Try again.";
  }
}

/** Google returns to /signin: `useOauth` redeems the code there. */
export function GoogleCallback() {
  const router = useRouter();
  const { flowError } = useOauth();
  const { isAuthenticated } = useConvexAuth();

  useEffect(() => {
    if (isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isAuthenticated, router]);

  return flowError ? (
    <p className="mb-4 text-sm font-medium text-danger" role="alert">
      {flowMessage(flowError.error)}
    </p>
  ) : null;
}
