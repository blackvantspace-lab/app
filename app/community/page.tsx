import type { Metadata } from "next";
import { CommunityView } from "@/components/CommunityView";
import { INSTRUMENTS } from "@/lib/instruments";
import { getAllAnalyses } from "@/lib/providers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trader Community",
  description:
    "Share trade setups, tag tickers with your bias, and follow what other traders are watching across forex, crypto and stocks on BlackVant.",
  alternates: { canonical: "/community" },
  openGraph: {
    title: "Trader Community — BlackVant",
    description: "Post setups, tag a ticker, and discuss forex, crypto and stock ideas with data-first context.",
    url: "/community",
  },
};

export default async function CommunityPage() {
  const analyses = await getAllAnalyses("1D");
  const trending = [...analyses]
    .sort((a, b) => Math.abs(b.score) - Math.abs(a.score))
    .slice(0, 5)
    .map((a) => ({
      symbol: a.symbol,
      name: a.name,
      market: a.market,
      price: a.price,
      changePct: a.changePct,
      decimals: a.decimals,
      prefix: a.prefix,
      signal: a.signal,
      score: a.score,
    }));
  const instruments = INSTRUMENTS.map((i) => ({ symbol: i.symbol, name: i.name, market: i.market }));

  return (
    <div className="relative overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-220px] -z-10 h-[460px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.08] blur-[120px]" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="max-w-3xl">
          <span className="eyebrow">Community</span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Trade ideas in the open.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Post what you&apos;re watching, tag a ticker and your bias, and see how other traders are reading the same
            markets. Data first, opinions second.
          </p>
        </div>

        <div className="mt-10">
          <CommunityView trending={trending} instruments={instruments} />
        </div>
      </div>
    </div>
  );
}
