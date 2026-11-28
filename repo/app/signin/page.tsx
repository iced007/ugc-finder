import { AuthForm } from "@/components/auth/AuthForm";
import { APP_NAME } from "@/lib/config";

export default function SignInPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-canvas px-5 py-12 sm:px-8">
      <section className="w-full max-w-md rounded-2xl border border-line bg-paper p-6 sm:p-8">
        <p className="mb-8 text-center text-lg font-bold tracking-tight text-ink">
          {APP_NAME}
        </p>
        <AuthForm mode="sign-in" />
      </section>
    </main>
  );
}
