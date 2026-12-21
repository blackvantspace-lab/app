import type { Metadata } from "next";
import { MarketsExplorer } from "@/components/MarketsExplorer";
import { MARKETS } from "@/lib/instruments";
import { getMarketRows } from "@/lib/providers";
import type { Market } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live Markets — Forex, Crypto & Stocks",
  description:
    "Streaming watchlist for forex, crypto and stocks with trend sparklines, RSI and BlackVant's AI signal on every instrument.",
  alternates: { canonical: "/markets" },
  openGraph: {
    title: "Live Markets — BlackVant",
    description: "Track forex, crypto and stocks with explainable AI signals and live-style quotes.",
    url: "/markets",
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
    <div className="relative overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-220px] -z-10 h-[460px] w-[900px] -translate-x-1/2 rounded-full bg-mint/[0.09] blur-[120px]" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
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
    </div>
  );
}
