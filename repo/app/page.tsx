import { CreatorCards } from "@/components/landing/CreatorCards";
import { CtaBand } from "@/components/landing/CtaBand";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { IntroHero } from "@/components/landing/IntroHero";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-canvas text-ink">
      <IntroHero header={<Header />} />
      <main className="flex flex-1 flex-col">
        <HowItWorks />
        <CreatorCards />
        <CtaBand />
      </main>
      <Footer />
    </div>
  );
}
