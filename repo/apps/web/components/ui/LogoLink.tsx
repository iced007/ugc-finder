import Link from "next/link";

import { Logo } from "@/components/ui/Logo";

/** The centred wordmark at the top of a standalone card, linking home. */
export function LogoLink() {
  return (
    <div className="mb-8 flex justify-center">
      <Link className="inline-flex min-h-11 items-center px-1" href="/">
        <Logo className="h-10 w-auto" />
      </Link>
    </div>
  );
}
