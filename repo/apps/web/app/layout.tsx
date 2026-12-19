import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Inter, Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";
import { Suspense } from "react";
import { ConvexClerkProvider } from "@/components/providers/ConvexClerkProvider";
import { Logo } from "@/components/ui/Logo";
import { APP_NAME } from "@/lib/config";
import { SITE_URL } from "@/lib/siteUrl";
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

const description =
  "JORA brings Bangladeshi brands and UGC creators together. Find creators, agree a brief and get content made.";

// The browser bar matches the page ground: `canvas` in globals.css (metadata cannot read CSS variables).
export const viewport: Viewport = { themeColor: "#FAF8F5" };

export const metadata: Metadata = {
  // The share image and canonical links need an absolute address (S.1).
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${APP_NAME} | UGC creators for Bangladeshi brands`,
    template: `%s | ${APP_NAME}`,
  },
  description,
  openGraph: {
    type: "website",
    siteName: APP_NAME,
    locale: "en_BD",
    description,
  },
  twitter: { card: "summary_large_image" },
};

// Tells search engines who runs the site (S.2). Static, so safe to inline.
const organizationJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: APP_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/logo/jora-icon.svg`,
  description,
  areaServed: "BD",
});

// Cloudflare Web Analytics (CF.1). The token is public; production only, so dev sends nothing.
const cloudflareBeacon = JSON.stringify({
  token: "5d615cbd63a34c6287131853e3221636",
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${inter.variable} ${hind.variable} ${octopia.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-ink">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: organizationJsonLd }}
        />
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
        {process.env.NODE_ENV === "production" && (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={cloudflareBeacon}
          />
        )}
      </body>
    </html>
  );
}
