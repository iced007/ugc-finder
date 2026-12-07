"use client";

import { HandleSSOCallback } from "@clerk/nextjs";
import { useRouter } from "next/navigation";

/** Where Google, Facebook and Apple send the browser back to. */
export default function SSOCallbackPage() {
  const router = useRouter();

  return (
    <main className="text-ink-soft flex flex-1 items-center justify-center px-4 py-16 text-sm">
      <p role="status">Signing you in…</p>
      <HandleSSOCallback
        navigateToApp={({ decorateUrl }) => {
          const url = decorateUrl("/dashboard");

          if (url.startsWith("http")) {
            window.location.href = url;
          } else {
            router.push(url);
          }
        }}
        navigateToSignIn={() => router.push("/signin")}
        navigateToSignUp={() => router.push("/signup")}
      />
      <div id="clerk-captcha" />
    </main>
  );
}
