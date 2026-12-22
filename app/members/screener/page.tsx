import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ScreenerView, type ScreenerItem } from "@/components/ScreenerView";
import { getAllAnalyses } from "@/lib/providers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Market Screener" };

export default async function MembersScreenerPage() {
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
    <div className="w-full max-w-full min-w-0 space-y-5">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Market Screener" }]} />
      <div>
        <p className="eyebrow">Members Area</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Market Screener</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Scan forex, crypto, and stocks scored by the BlackVant engine. Filter by signal, confidence, and market.
        </p>
      </div>
      <ScreenerView items={items} />
    </div>
  );
}
