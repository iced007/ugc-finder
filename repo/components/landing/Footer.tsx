import { Logo } from "@/components/ui/Logo";
import { APP_NAME } from "@/lib/config";
import { SIMULATED_PAYMENT_NOTE } from "@/lib/orderStatus";

export function Footer() {
  return (
    <footer className="bg-night text-canvas">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 border-t border-canvas/16 px-5 py-8 text-sm sm:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Logo className="h-10 w-auto self-start sm:self-auto" tone="dark" />
          <p>Made in Bangladesh.</p>
        </div>
        <p>{SIMULATED_PAYMENT_NOTE}</p>
        <p>© 2026 {APP_NAME}. All rights reserved.</p>
      </div>
    </footer>
  );
}
