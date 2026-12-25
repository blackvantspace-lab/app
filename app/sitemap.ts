import type { MetadataRoute } from "next";
import { INSTRUMENTS } from "@/lib/instruments";
import { articleSlugs } from "@/lib/articles";
import { SITE_URL } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE_URL;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${base}/articles`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/markets`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/screener`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/ai`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/pricing`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/terminal`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${base}/community`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/risk-disclosure`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/docs`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
  ];

  const instrumentRoutes: MetadataRoute.Sitemap = INSTRUMENTS.map((instrument) => ({
    url: `${base}/markets/${instrument.symbol}`,
    lastModified: now,
    changeFrequency: "hourly" as const,
    priority: 0.7,
  }));

  const articleRoutes: MetadataRoute.Sitemap = articleSlugs().map((slug) => ({
    url: `${base}/articles/${slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...instrumentRoutes, ...articleRoutes];
}
