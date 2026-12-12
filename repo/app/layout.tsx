import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Hind_Siliguri, Inter, Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";
import { Suspense } from "react";
import { ConvexClerkProvider } from "@/components/providers/ConvexClerkProvider";
import { Logo } from "@/components/ui/Logo";
import { APP_NAME } from "@/lib/config";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Bangla only: Plus Jakarta Sans and Inter have no Bengali glyphs.
const hind = Hind_Siliguri({
  variable: "--font-hind",
  subsets: ["bengali"],
  weight: ["400", "500", "600"],
});

// Landing hero headline only. Octopia Neue by Death of Typography,
// SIL Open Font License. One weight, no Bengali glyphs.
const octopia = localFont({
  src: "./fonts/DTOctopiaNeue-Regular.otf",
  variable: "--font-octopia",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  // Netlify sets URL at build; the share image needs an absolute address.
  metadataBase: process.env.URL ? new URL(process.env.URL) : undefined,
  title: {
    default: `${APP_NAME} | Hire Bangladeshi creators to post for your brand`,
    template: `%s | ${APP_NAME}`,
  },
  description:
    "JORA brings Bangladeshi brands and UGC creators together. Find creators, agree a brief and get content made.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${inter.variable} ${hind.variable} ${octopia.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <Suspense
          fallback={
            <div
              className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 text-sm text-ink-soft"
              role="status"
            >
              <Logo className="h-10 w-auto" decorative />
              Loading…
            </div>
          }
        >
          <ClerkProvider>
            <ConvexClerkProvider>{children}</ConvexClerkProvider>
          </ClerkProvider>
        </Suspense>
      </body>
    </html>
  );
}
