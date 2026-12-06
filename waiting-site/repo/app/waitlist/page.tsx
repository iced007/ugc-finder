import type { Metadata } from "next";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { WaitlistForm } from "@/components/landing/WaitlistForm";

export const metadata: Metadata = { title: "Join the waitlist" };

export default function WaitlistPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Header />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <h1 className="text-3xl font-extrabold">Join the waitlist</h1>
        <p className="mt-3 mb-8 text-base leading-7 text-ink-soft">
          JORA is opening soon. Leave your email and we&apos;ll let you know when you can sign up.
        </p>
        <WaitlistForm />
      </main>
      <Footer />
    </div>
  );
}
