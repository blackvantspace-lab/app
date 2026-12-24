import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ScreenerView, type ScreenerItem } from "@/components/ScreenerView";
import { getAllAnalyses } from "@/lib/providers";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getAnalysisBalance, getFeatureCost } from "@/lib/monetization";
import type { SignalType } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Market Screener" };

export default async function MembersScreenerPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const [balance, screenerFullCost, exportCost] = await Promise.all([
    getAnalysisBalance(supabase, user.id),
    getFeatureCost(supabase, "screener_full"),
    getFeatureCost(supabase, "screener_export"),
  ]);

  const analyses = await getAllAnalyses("1D", { allowForexStocks: true, allowStockFallback: true });
  const totalCount = analyses.length;
  const locked = balance < screenerFullCost;

  if (locked) {
    // Free teaser: market breadth counts + top rows by |score| with engine
    // columns stripped server-side (never sent to a locked client).
    const breadth: Record<SignalType, number> = { STRONG_BUY: 0, BUY: 0, NEUTRAL: 0, SELL: 0, STRONG_SELL: 0 };
    for (const a of analyses) breadth[a.signal] += 1;
    const topRows = [...analyses]
      .sort((a, b) => Math.abs(b.score) - Math.abs(a.score))
      .slice(0, 3);
    const items: ScreenerItem[] = topRows.map((a) => ({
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
      locked: true,
    }));

    return (
      <div className="w-full max-w-full min-w-0 space-y-5">
        <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Market Screener" }]} />
        <div>
          <p className="eyebrow">Members Area</p>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Market Screener</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Scan forex, crypto, and stocks scored by the BlackVant engine. Market breadth is free; the full
            {` ${totalCount}`}-instrument screener (RSI, Confidence, Score, signals) unlocks with BVcredit from your
            BVsmart Analysis Wallet.
          </p>
        </div>
        <ScreenerView
          items={items}
          locked
          unlockCost={screenerFullCost}
          balance={balance}
          breadth={breadth}
          totalCount={totalCount}
          exportCost={exportCost}
        />
      </div>
    );
  }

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
          Full access — all {totalCount} instruments with engine scores. Filter by signal, confidence, and market. CSV
          export is charged per export in BVcredit.
        </p>
      </div>
      <ScreenerView items={items} balance={balance} totalCount={totalCount} exportCost={exportCost} />
    </div>
  );
}