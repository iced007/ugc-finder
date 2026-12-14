import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/siteUrl";

// Waiting-list site: only the landing page and the waitlist are open. The
// closed routes redirect to /waitlist, so keep crawlers off them.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/brand",
        "/creator",
        "/dashboard",
        "/onboarding",
        "/signin",
        "/signup",
        "/sso-callback",
        "/api/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
