import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

const PRIVATE_PATHS = [
  "/members",
  "/members/",
  "/api",
  "/api/",
  "/auth",
  "/auth/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

const AI_CRAWLERS = ["GPTBot", "OAI-SearchBot", "PerplexityBot", "ClaudeBot", "Google-Extended"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_PATHS,
      },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: [
          "/",
          "/articles",
          "/markets",
          "/screener",
          "/ai",
          "/pricing",
          "/terminal",
          "/community",
          "/about",
          "/privacy",
          "/terms",
          "/risk-disclosure",
          "/docs",
          "/llms.txt",
        ],
        disallow: PRIVATE_PATHS,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
