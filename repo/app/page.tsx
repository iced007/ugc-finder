import { CtaBand } from "@/components/landing/CtaBand";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { IntroHero } from "@/components/landing/IntroHero";
import { MoneyTracker } from "@/components/landing/MoneyTracker";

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
