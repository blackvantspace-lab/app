import type { MetadataRoute } from "next";
import { INSTRUMENTS } from "@/lib/instruments";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://blackvant.space";
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/markets`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/screener`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/ai`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/community`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
  ];
  const instrumentRoutes: MetadataRoute.Sitemap = INSTRUMENTS.map((i) => ({
    url: `${base}/markets/${i.symbol}`,
    lastModified: now,
    changeFrequency: "hourly",
    priority: 0.7,
  }));
  return [...staticRoutes, ...instrumentRoutes];
}
