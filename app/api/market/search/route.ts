import { NextResponse } from "next/server";
import { searchSymbols } from "@/lib/market";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const symbols = searchSymbols(q.slice(0, 60));
  return NextResponse.json(
    { query: q, count: symbols.length, symbols, updatedAt: Date.now() },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
  );
}
