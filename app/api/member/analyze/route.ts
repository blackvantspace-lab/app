import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAnalysis, getAllAnalyses } from "@/lib/providers";
import { getInstrument } from "@/lib/instruments";
import { normalizeTimeframeParam } from "@/lib/market/symbols";
import {
  getAnalysisBalance,
  getFeatureCost,
  getUnlockedSymbols,
  hasAnyTerminalUnlock,
  hasTerminalUnlock,
} from "@/lib/monetization";
import type { Analysis, AnalysisPreview, Timeframe } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * GET /api/member/analyze  — PAYG-gated engine output for the member area.
 *
 * Unlike the public marketing API (/api/analyze, which powers /markets), this
 * endpoint enforces BVcredit gating from the BVsmart Analysis wallet:
 *
 *  - ?symbol=BTCUSD&tf=1D          Full 7-factor output ONLY with an active
 *                                  terminal_unlock entitlement (5 BVcredit,
 *                                  24h). Otherwise a chart-safe preview
 *                                  (price/candles/EMA only, locked: true).
 *  - ?symbol=BTCUSD&brief=1        Brief reading (signal/score/confidence/rsi)
 *                                  for members whose Analysis balance >=
 *                                  screener_full cost; locked otherwise.
 *  - (no symbol)                   Radar feed: brief readings for every
 *                                  instrument when the Analysis balance >=
 *                                  screener_full cost (or any active unlock);
 *                                  price-only preview rows otherwise.
 *
 * Guests (no session) always receive locked/preview payloads.
 */

const NO_STORE = { "Cache-Control": "no-store, max-age=0" } as const;

/** Chart-safe fields every preview row carries (no engine output). */
type PreviewCore = Pick<
  Analysis,
  | "symbol" | "name" | "market" | "timeframe" | "price" | "changePct"
  | "decimals" | "prefix" | "source" | "dataMode" | "provider" | "generatedAt"
  | "candles" | "overlays"
>;

/** Chart-safe preview subset: price + candles + EMA overlays, no engine output. */
function toPreview(a: Analysis): PreviewCore {
  return {
    symbol: a.symbol,
    name: a.name,
    market: a.market,
    timeframe: a.timeframe,
    price: a.price,
    changePct: a.changePct,
    decimals: a.decimals,
    prefix: a.prefix,
    source: a.source,
    dataMode: a.dataMode,
    provider: a.provider,
    generatedAt: a.generatedAt,
    candles: a.candles,
    overlays: a.overlays,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tf = normalizeTimeframeParam(searchParams.get("tf")) ?? ("1D" as Timeframe);
  const symbolParam = searchParams.get("symbol");
  const briefMode = searchParams.get("brief") === "1";

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = typeof claims?.claims?.sub === "string" ? claims.claims.sub : null;

  const [screenerFullCost, terminalUnlockCost] = await Promise.all([
    getFeatureCost(supabase, "screener_full"),
    getFeatureCost(supabase, "terminal_unlock"),
  ]);

  const balance = userId ? await getAnalysisBalance(supabase, userId) : 0;
  const canSeeBriefs = Boolean(userId) && balance >= screenerFullCost;

  // ---------------- Radar feed (no symbol) ----------------
  if (!symbolParam) {
    const anyUnlock = userId ? await hasAnyTerminalUnlock(supabase, userId) : false;
    const unlockedSymbols = userId ? await getUnlockedSymbols(supabase, userId) : new Set<string>();
    const unlocked = canSeeBriefs || unlockedSymbols.size > 0;

    if (!unlocked) {
      // Preview: price action only — no engine readings.
      const analyses = await getAllAnalyses(tf, { allowForexStocks: true, allowStockFallback: true });
      return NextResponse.json(
        {
          timeframe: tf,
          updatedAt: Date.now(),
          locked: true,
          authRequired: !userId,
          signedIn: Boolean(userId),
          balance: userId ? balance : undefined,
          unlockCost: screenerFullCost,
          analyses: analyses.map((a) => ({
            symbol: a.symbol,
            name: a.name,
            market: a.market,
            price: a.price,
            changePct: a.changePct,
            decimals: a.decimals,
            prefix: a.prefix,
          })),
        },
        { headers: NO_STORE },
      );
    }

    const analyses = await getAllAnalyses(tf, { allowForexStocks: true, allowStockFallback: true });
    return NextResponse.json(
      {
        timeframe: tf,
        updatedAt: Date.now(),
        locked: unlockedSymbols.size === 0,
        analyses: analyses.map((a) => ({
          symbol: a.symbol,
          name: a.name,
          market: a.market,
          price: a.price,
          changePct: a.changePct,
          decimals: a.decimals,
          prefix: a.prefix,
          ...(unlockedSymbols.has(a.symbol) ? { brief: a.brief } : {}),
        })),
      },
      { headers: NO_STORE },
    );
  }

  // ---------------- Single symbol ----------------
  const inst = getInstrument(symbolParam);
  if (!inst) {
    return NextResponse.json({ error: `Unknown symbol: ${symbolParam}` }, { status: 400 });
  }

  const analysis = await getAnalysis(inst.symbol, tf, { allowForexStocks: true, allowStockFallback: true });
  if (!analysis) {
    return NextResponse.json({ error: `No data for ${inst.symbol}` }, { status: 404 });
  }

  if (briefMode) {
    if (!canSeeBriefs) {
      return NextResponse.json(
        {
          symbol: analysis.symbol,
          locked: true,
          authRequired: !userId,
          signedIn: Boolean(userId),
          balance: userId ? balance : undefined,
          unlockCost: screenerFullCost,
        },
        { headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { symbol: analysis.symbol, timeframe: tf, locked: false, ...analysis.brief },
      { headers: NO_STORE },
    );
  }

  // Full engine output requires an active per-symbol unlock entitlement.
  const entitled = userId ? await hasTerminalUnlock(supabase, userId, inst.symbol) : false;
  if (!entitled) {
    const preview: AnalysisPreview = {
      ...toPreview(analysis),
      locked: true,
      unlockCost: terminalUnlockCost,
      unlockFeature: "terminal_unlock",
      authRequired: !userId,
      signedIn: Boolean(userId),
      balance: userId ? balance : undefined,
    };
    return NextResponse.json(preview, { headers: NO_STORE });
  }

  return NextResponse.json({ ...analysis, locked: false }, { headers: NO_STORE });
}