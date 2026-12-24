import { NextResponse } from "next/server";
import { getQuotes, summarizeDataMode } from "@/lib/market";
import { whiteLabelQuote } from "@/lib/market/public";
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
  // The full terminal universe (51 instruments) must fit in one shared
  // snapshot request — keep headroom above INSTRUMENTS.length.
  ).slice(0, 64);

  if (!symbols.length) {
    return NextResponse.json(
      { error: "Provide one or more valid symbols, e.g. ?symbols=BTCUSD,EURUSD" },
      { status: 400 },
    );
  }

  try {
    // Client-side page hydration uses the quota-safe public feed path. The keyed
    // provider budget is reserved for explicit /api/market/quote and
    // /api/market/history requests, which are cached at the edge.
    const hydrate = searchParams.get("hydrate") === "1";
    const options = hydrate ? { allowForexStocks: false, allowStockFallback: false } : {};
    const rawQuotes = (await getQuotes(symbols, options)).filter((q): q is NonNullable<typeof q> => Boolean(q));
    const quotes = rawQuotes.map(whiteLabelQuote);
    const dataMode = summarizeDataMode(quotes.map((q) => q.dataMode));
    const sources = Array.from(new Set(quotes.map((q) => q.source)));
    const source = sources.length === 1 ? sources[0] : sources.length ? "BVS Multi-Feed" : "BVS Indicative Feed";
    return NextResponse.json(
      {
        quotes,
        quote: quotes[0] ?? null,
        dataMode,
        feed: dataMode,
        source,
        updatedAt: quotes.reduce((latest, quote) => Math.max(latest, quote.updatedAt ?? 0), Date.now()),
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
