import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { MarketsExplorer } from "@/components/MarketsExplorer";
import { MARKETS } from "@/lib/instruments";
import { getMarketRows } from "@/lib/providers";
import type { Market } from "@/lib/types";
import { SITE_URL, breadcrumbJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live Markets — Forex, Crypto & Stocks",
  description:
    "Streaming watchlist for 22 forex, crypto and stock instruments with trend sparklines, RSI, risk levels and BlackVant's transparent 7-factor AI signal.",
  keywords: ["forex market watchlist", "crypto prices", "stock market analysis", "AI trading signals"],
  alternates: { canonical: "/markets" },
  openGraph: {
    title: "Live Markets — Forex, Crypto & Stocks | BlackVant",
    description: "Track forex, crypto and stocks with explainable AI signals and live-style quotes.",
    url: `${SITE_URL}/markets`,
    siteName: "BlackVant",
    type: "website",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "BlackVant live markets" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Live Markets — BlackVant",
    description: "Forex, crypto and stock watchlists with transparent 7-factor AI signals.",
    images: ["/opengraph-image.png"],
  },
};

export default async function MarketsPage({
  searchParams,
}: {
  searchParams: Promise<{ market?: string }>;
}) {
  const { market } = await searchParams;
  const initialMarket = MARKETS.includes(market as Market) ? (market as Market) : "all";
  const rows = await getMarketRows();

  return (
    <div className="relative w-full max-w-full overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-220px] -z-10 h-[460px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.09] blur-[120px]" aria-hidden="true" />

      <div className="mx-auto w-full max-w-7xl min-w-0 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Markets" }]} />
        <div className="max-w-3xl">
          <span className="eyebrow">Markets</span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Global markets, one watchlist.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Forex, crypto and stocks, scored by the same seven-factor engine. Prices stream through the session &mdash;
            tap any instrument to open its full analysis, chart and risk plan.
          </p>
        </div>

        <div className="mt-10">
          <MarketsExplorer rows={rows} initialMarket={initialMarket} />
        </div>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Markets", path: "/markets" },
            ]),
          ),
        }}
      />
    </div>
  );
}
