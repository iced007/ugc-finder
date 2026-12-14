import type { Metadata } from "next";

import { CtaBand } from "@/components/landing/CtaBand";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { IntroHero } from "@/components/landing/IntroHero";
import { MoneyTracker } from "@/components/landing/MoneyTracker";

export const metadata: Metadata = {
  // Absolute, so the layout's " | JORA" template is not added twice.
  title: { absolute: "JORA | UGC creators for Bangladeshi brands" },
  description:
    "Hire Bangladeshi UGC creators to post about your brand on their own pages. Brief, approve and pay in one place.",
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas text-ink">
      <IntroHero header={<Header tone="night" />} />
      <main className="flex flex-1 flex-col">
        <HowItWorks />
        <MoneyTracker />
        <CtaBand />
      </main>
      <Footer />
    </div>
  );
}
