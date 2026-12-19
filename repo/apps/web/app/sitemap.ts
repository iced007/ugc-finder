import { fetchQuery } from "convex/nextjs";
import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

import { api } from "@/convex/_generated/api";
import { SITE_URL } from "@/lib/siteUrl";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Rebuilt at most about once a day; new creators wait until then (S.2).
  "use cache";
  cacheLife("days");

  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/creators`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/faq`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];

  // The static pages still go out if Convex cannot be reached.
  const creators = await fetchQuery(api.creators.listForSitemap, {}).catch(
    () => [],
  );

  return [
    ...pages,
    ...creators.map(({ profileId }) => ({
      url: `${SITE_URL}/creators/${profileId}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
