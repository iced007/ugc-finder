import type { Metadata } from "next";

import { APP_NAME } from "@/lib/config";

// The directory page is a client component, so its metadata lives here.
export const metadata: Metadata = {
  // A plain string here would drop the root " | JORA" template for creator pages.
  title: {
    default: "Find UGC creators in Bangladesh",
    template: `%s | ${APP_NAME}`,
  },
  description:
    "Browse approved Bangladeshi UGC creators by category, platform, price and followers, then hire them to post about your brand.",
  alternates: { canonical: "/creators" },
};

export default function CreatorsLayout({ children }: LayoutProps<"/creators">) {
  return children;
}
