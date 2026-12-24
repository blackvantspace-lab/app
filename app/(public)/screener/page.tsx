import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ScreenerView, type ScreenerItem } from "@/components/ScreenerView";
import { getAllAnalyses } from "@/lib/providers";
import { SITE_URL, breadcrumbJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Signal Screener — Forex, Crypto & Stocks",
  description:
    "Screen all 51 forex, crypto and stock instruments by AI signal, conviction score, confidence and RSI. Filter, sort and export results to CSV.",
  keywords: ["market screener", "stock screener", "forex signal screener", "crypto screener", "RSI filter"],
  alternates: { canonical: "/screener" },
  openGraph: {
    title: "Signal Screener — Forex, Crypto & Stocks | BlackVant",
    description: "Rank 51 instruments by the transparent BlackVant 7-factor conviction engine and export to CSV.",
    url: `${SITE_URL}/screener`,
    siteName: "BlackVant",
    type: "website",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "BlackVant signal screener" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Signal Screener — BlackVant",
    description: "Rank 51 instruments by the 7-factor engine and export to CSV.",
    images: ["/opengraph-image.png"],
  },
};

export default async function ScreenerPage() {
  const analyses = await getAllAnalyses("1D");
  const items: ScreenerItem[] = analyses.map((a) => ({
    symbol: a.symbol,
    name: a.name,
    market: a.market,
    price: a.price,
    changePct: a.changePct,
    decimals: a.decimals,
    prefix: a.prefix,
    source: a.source,
    dataMode: a.dataMode,
    updatedAt: a.generatedAt,
    signal: a.signal,
    score: a.score,
    confidence: a.confidence,
    rsi: a.indicators.rsi,
    levels: a.levels,
    plan: a.plan,
  }));

  return (
    <div className="relative w-full max-w-full overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-220px] -z-10 h-[460px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.09] blur-[120px]" aria-hidden="true" />

      <div className="mx-auto w-full max-w-7xl min-w-0 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Screener" }]} />
        <div className="max-w-3xl">
          <span className="eyebrow">Screener</span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Find the strongest signals in seconds.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Every instrument in the BlackVant universe, ranked by the engine&apos;s conviction score. Filter by market or
            signal, sort by confidence or momentum, and export what you find.
          </p>
        </div>

        <div className="mt-10">
          <ScreenerView items={items} />
        </div>

        <p className="mt-5 text-xs leading-relaxed text-faint">
          Scores range from -100 (maximum bearish) to +100 (maximum bullish). A score above +15 is classified as Buy, above
          +45 as Strong Buy, and the same thresholds apply in reverse for Sell and Strong Sell. Confidence measures how
          strongly the seven factors agree. Signals are algorithmic and educational &mdash; not financial advice.
        </p>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Screener", path: "/screener" },
            ]),
          ),
        }}
      />
    </div>
  );
}
