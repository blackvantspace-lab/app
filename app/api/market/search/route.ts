import { NextResponse } from "next/server";
import { searchSymbols } from "@/lib/market";
import { publicFeedLabel } from "@/lib/market/public";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const symbols = searchSymbols(q.slice(0, 60)).map((item) => ({
    ...item,
    provider: publicFeedLabel(item.dataMode),
  }));
  return NextResponse.json(
    { query: q, count: symbols.length, symbols, updatedAt: Date.now() },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
  );
}
