import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trading Terminal",
  description:
    "BlackVant Terminal: TradingView-style workspace for 51 forex, crypto and stock instruments with explainable 7-factor signals, confidence scores and risk levels.",
  alternates: { canonical: "/terminal" },
  openGraph: {
    title: "Trading Terminal | BlackVant",
    description: "A focused market terminal with 7-factor signals, confidence scores and instrument analysis.",
    url: "https://www.blackvant.space/terminal",
    siteName: "BlackVant",
    type: "website",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "BlackVant Trading Terminal" }],
  },
};

export default function TerminalPage() {
  return null; // Layout provides the full workspace
}