import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/siteUrl";

// Waiting-list site: the creator directory is closed, so no creator pages.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/waitlist`, changeFrequency: "monthly", priority: 0.8 },
  ];
}
