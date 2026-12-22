import { NextResponse } from "next/server";
import { getQuotes, summarizeDataMode } from "@/lib/market";
import { getInstrument } from "@/lib/instruments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_HEADERS = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("symbols") ?? searchParams.get("symbol") ?? "";
  const symbols = Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s.length > 0 && Boolean(getInstrument(s))),
    ),
  ).slice(0, 30);

  if (!symbols.length) {
    return NextResponse.json(
      { error: "Provide one or more valid symbols, e.g. ?symbols=BTCUSD,EURUSD" },
      { status: 400 },
    );
  }

  try {
    // Client-side page hydration uses a quota-safe mode: Binance (free) + Finnhub stock
    // quotes only. The shared Twelve Data credit budget is reserved for explicit
    // /api/market/quote and /api/market/history requests, which are cached at the edge.
    const hydrate = searchParams.get("hydrate") === "1";
    const options = hydrate ? { allowTwelveData: false, allowFinnhub: true } : {};
    const quotes = (await getQuotes(symbols, options)).filter((q): q is NonNullable<typeof q> => Boolean(q));
    const dataMode = summarizeDataMode(quotes.map((q) => q.dataMode));
    const sources = Array.from(new Set(quotes.map((q) => q.source)));
    const source = sources.length === 1 ? sources[0] : sources.length ? "Mixed" : "Demo";
    return NextResponse.json(
      {
        quotes,
        quote: quotes[0] ?? null,
        dataMode,
        source,
        updatedAt: Date.now(),
      },
      { headers: CACHE_HEADERS },
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load quotes", detail: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
