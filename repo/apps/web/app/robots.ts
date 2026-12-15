import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/siteUrl";

// Signed-in areas and sign-in flows stay out of search. "/creator/" with the
// slash keeps the public "/creators" directory open.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/brand",
        "/creator$",
        "/creator/",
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
