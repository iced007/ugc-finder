import { Button } from "@/components/ui/Button";
import { LogoLink } from "@/components/ui/LogoLink";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center">
      <LogoLink />
      <h1 className="mb-6 text-2xl font-bold">We couldn&apos;t find that page</h1>
      <Button href="/">Go to the home page</Button>
    </main>
  );
}
