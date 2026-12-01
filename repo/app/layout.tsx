import type { Metadata } from "next";
import { Hind_Siliguri, Inter, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { APP_NAME } from "@/lib/config";
import { ConvexAuthNextjsServerProvider } from "@/lib/convexAuth";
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

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} | Better connections. Better content.`,
    template: `%s | ${APP_NAME}`,
  },
  description:
    "JORA brings Bangladeshi brands and UGC creators together. Find creators, agree a brief and get content made.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${inter.variable} ${hind.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <Suspense
          fallback={
            <div
              className="flex min-h-dvh flex-1 items-center justify-center text-sm text-ink-soft"
              role="status"
            >
              Loading…
            </div>
          }
        >
          <ConvexAuthNextjsServerProvider>
            {children}
          </ConvexAuthNextjsServerProvider>
        </Suspense>
      </body>
    </html>
  );
}
