import { RoleChoice } from "@/components/auth/RoleChoice";
import { UsernameStep } from "@/components/auth/UsernameStep";
import { LogoLink } from "@/components/ui/LogoLink";

export default function OnboardingPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-5 py-12 sm:px-8">
      <section className="w-full max-w-md rounded-2xl border border-line bg-paper p-6 sm:p-8">
        <LogoLink />
        <UsernameStep>
          <RoleChoice />
        </UsernameStep>
      </section>
    </main>
  );
}
