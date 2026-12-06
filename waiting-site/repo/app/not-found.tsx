import { Button } from "@/components/ui/Button";
import { LogoLink } from "@/components/ui/LogoLink";
import { EmptyState } from "@/components/ui/States";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center sm:px-8">
      <LogoLink />
      <h1 className="mb-6 text-2xl font-bold">We couldn&apos;t find that page</h1>
      <div className="w-full max-w-md">
        <EmptyState
          title="This page doesn't exist"
          text="The link may be old or mistyped. Start from the home page, or browse creators."
          action={
            <>
              <Button href="/">Go to the home page</Button>
              <Button href="/creators" variant="secondary">
                Find creators
              </Button>
            </>
          }
        />
      </div>
    </main>
  );
}
