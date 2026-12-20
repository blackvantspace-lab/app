import { NextResponse } from "next/server";
import { MARKETS } from "@/lib/instruments";
import { dataMode, getMarketRows, getQuotes } from "@/lib/providers";
import type { Market } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * GET /api/market                 -> all quotes
 * GET /api/market?market=crypto   -> quotes for one market
 * GET /api/market?view=rows       -> quotes + sparkline + AI brief (used by the watchlist)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const marketParam = searchParams.get("market");
  const view = searchParams.get("view");

  if (marketParam && !MARKETS.includes(marketParam as Market)) {
    return NextResponse.json({ error: `Invalid market. Use one of: ${MARKETS.join(", ")}` }, { status: 400 });
  }
  const market = (marketParam as Market | null) ?? undefined;

  try {
    if (view === "rows" && !market) {
      const rows = await getMarketRows();
      return NextResponse.json({ mode: dataMode(), updatedAt: Date.now(), rows });
    }
    const quotes = await getQuotes(market);
    return NextResponse.json({ mode: dataMode(), updatedAt: Date.now(), quotes });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load market data", detail: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
