import type { Metadata } from "next";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { WaitlistForm } from "@/components/landing/WaitlistForm";

export const metadata: Metadata = {
  title: "Join the waitlist",
  description:
    "Be first in when JORA opens: the Bangladeshi marketplace where brands hire UGC creators to post on their own pages.",
  alternates: { canonical: "/waitlist" },
};

export default async function WaitlistPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  return (
    <div className="flex min-h-svh flex-col bg-night text-canvas" data-night-top="">
      {/* The navy focus ring does not show on night. */}
      <div className="[&_:focus-visible]:outline-marigold">
        <Header tone="night" />
      </div>
      <main className="mx-auto grid w-full max-w-6xl flex-1 content-center items-center gap-8 px-5 py-10 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="text-[36px] leading-none font-extrabold tracking-[-0.03em] sm:text-[56px]">
            Be one of the first on JORA
          </h1>
          <p className="mt-5 max-w-md text-lg">
            Brands hire Bangladeshi creators to post on their own pages. JORA is opening soon.
          </p>
        </div>
        <div className="w-full max-w-lg rounded-(--radius-card) bg-card p-4 text-ink sm:p-6 lg:justify-self-end">
          <WaitlistForm initialRole={role === "brand" || role === "creator" ? role : undefined} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
