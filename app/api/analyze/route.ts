import { NextResponse } from "next/server";
import { getInstrument, TIMEFRAMES } from "@/lib/instruments";
import { getAllAnalyses, getAnalysis } from "@/lib/providers";
import type { Timeframe } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * GET /api/analyze?symbol=BTCUSD&tf=1D  -> full engine output for one instrument
 * GET /api/analyze                       -> brief analysis for every instrument
 * GET /api/analyze?symbol=BTCUSD&light=1 -> brief only (no candles)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol");
  const tfParam = searchParams.get("tf") ?? "1D";
  const light = searchParams.get("light") === "1";

  if (!TIMEFRAMES.includes(tfParam as Timeframe)) {
    return NextResponse.json({ error: `Invalid timeframe. Use one of: ${TIMEFRAMES.join(", ")}` }, { status: 400 });
  }
  const tf = tfParam as Timeframe;

  try {
    if (!symbol) {
      const analyses = await getAllAnalyses(tf, { allowForexStocks: true, allowStockFallback: true });
      return NextResponse.json({
        timeframe: tf,
        updatedAt: Date.now(),
        analyses: analyses.map((a) => ({
          symbol: a.symbol,
          name: a.name,
          market: a.market,
          price: a.price,
          changePct: a.changePct,
          decimals: a.decimals,
          prefix: a.prefix,
          brief: a.brief,
          summary: a.summary,
          levels: a.levels,
          plan: a.plan,
          indicators: a.indicators,
        })),
      });
    }

    const inst = getInstrument(symbol);
    if (!inst) {
      return NextResponse.json({ error: `Unknown symbol: ${symbol}` }, { status: 404 });
    }
    const analysis = await getAnalysis(inst.symbol, tf, { allowForexStocks: true, allowStockFallback: true });
    if (!analysis) return NextResponse.json({ error: `No data for ${symbol}` }, { status: 404 });

    if (light) {
      return NextResponse.json({
        symbol: analysis.symbol,
        timeframe: analysis.timeframe,
        price: analysis.price,
        changePct: analysis.changePct,
        brief: analysis.brief,
        plan: analysis.plan,
        levels: analysis.levels,
        source: analysis.source,
        dataMode: analysis.dataMode,
        provider: analysis.provider,
        generatedAt: analysis.generatedAt,
      });
    }
    return NextResponse.json(analysis);
  } catch (error) {
    return NextResponse.json(
      { error: "Analysis failed", detail: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
