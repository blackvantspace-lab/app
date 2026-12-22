import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BlackVant — AI Market Intelligence",
    short_name: "BlackVant",
    description:
      "Explainable AI trading signals for forex, crypto and stocks — transparent engine, screener, and AI analyst.",
    start_url: "/",
    display: "standalone",
    background_color: "#030405",
    theme_color: "#030405",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
