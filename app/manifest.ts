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
        src: "/icon.png",
        sizes: "256x256",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/blackvant-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
