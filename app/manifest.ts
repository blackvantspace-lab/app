import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BlackVant — AI Market Intelligence",
    short_name: "BlackVant",
    description:
      "Explainable AI trading signals for forex, crypto and stocks — transparent engine, screener, and AI analyst.",
    start_url: "/",
    display: "standalone",
    background_color: "#05070a",
    theme_color: "#05070a",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/brand/blackvant-mark.svg",
        sizes: "256x256",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
