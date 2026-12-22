import { NextResponse } from "next/server";
import { getHistory, normalizeTimeframe, SUPPORTED_TIMEFRAMES } from "@/lib/market";
import { whiteLabelHistory } from "@/lib/market/public";
import { getInstrument } from "@/lib/instruments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE_HEADERS = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = (searchParams.get("symbol") ?? "").trim().toUpperCase();
  const timeframeRaw = searchParams.get("timeframe") ?? "1D";
  const timeframe = normalizeTimeframe(timeframeRaw);
  const limitRaw = Number(searchParams.get("limit") ?? 260);
  const limit = Number.isFinite(limitRaw) ? Math.max(60, Math.min(Math.floor(limitRaw), 500)) : 260;

  if (!symbol || !getInstrument(symbol)) {
    return NextResponse.json({ error: "Unknown or missing symbol" }, { status: 400 });
  }
  if (!timeframe) {
    return NextResponse.json(
      { error: `Invalid timeframe. Use one of: ${SUPPORTED_TIMEFRAMES.join(", ")}` },
      { status: 400 },
    );
  }

  try {
    const result = await getHistory(symbol, timeframe, limit);
    return NextResponse.json(
      {
        ...whiteLabelHistory(result),
        feed: result.dataMode,
        updatedAt: Date.now(),
      },
      { headers: CACHE_HEADERS },
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load market history", detail: error instanceof Error ? error.message : "unknown" },
      { status: 500 },
    );
  }
}
