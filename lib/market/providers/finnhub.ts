import type { Candle, Instrument, Quote, Timeframe } from "@/lib/types";

export const FINNHUB_PROVIDER = "Finnhub" as const;

const RESOLUTION: Record<Timeframe, string> = { "1H": "60", "4H": "240", "1D": "D" };
const CACHE = new Map<string, { expires: number; value: unknown }>();

export function hasFinnhubKey(): boolean {
  return Boolean(process.env.FINNHUB_API_KEY);
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

async function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  const res = await fetch(url, {
    next: { revalidate: 180 },
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Finnhub ${res.status}`);
  return (await res.json()) as T;
}

interface FinnhubCandles {
  s?: string;
  t?: number[];
  o?: number[];
  h?: number[];
  l?: number[];
  c?: number[];
  v?: number[];
}

export async function getFinnhubHistory(inst: Instrument, tf: Timeframe, limit: number): Promise<Candle[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) throw new Error("FINNHUB_API_KEY missing");
  if (inst.market !== "stocks") throw new Error("Finnhub fallback supports stocks only");
  const cacheKey = `fh:hist:${inst.symbol}:${tf}:${limit}`;
  const hit = CACHE.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value as Candle[];

  const step = tf === "1D" ? 86_400 : tf === "4H" ? 4 * 3_600 : 3_600;
  const to = Math.floor(Date.now() / 1000);
  const from = to - step * Math.max(60, Math.min(limit, 500));
  const url = `https://finnhub.io/api/v1/stock/candle?symbol=${encodeURIComponent(inst.symbol)}&resolution=${RESOLUTION[tf]}&from=${from}&to=${to}&token=${encodeURIComponent(key)}`;
  const data = await fetchJson<FinnhubCandles>(url);
  if (data.s !== "ok" || !data.t || !data.c || data.c.length < 20) throw new Error("Not enough Finnhub candles");
  const candles = data.t.map((t, i) => ({
    time: t * 1000,
    open: data.o?.[i] ?? data.c![i],
    high: data.h?.[i] ?? data.c![i],
    low: data.l?.[i] ?? data.c![i],
    close: data.c![i],
    volume: data.v?.[i] ?? inst.liquidity / 24,
  })).filter((c) => Number.isFinite(c.close));
  CACHE.set(cacheKey, { expires: Date.now() + 180_000, value: candles });
  return candles;
}

interface FinnhubQuoteResponse {
  c?: number;
  d?: number | null;
  dp?: number | null;
  h?: number;
  l?: number;
  o?: number;
  pc?: number;
  t?: number;
}

export async function getFinnhubQuote(inst: Instrument): Promise<Quote> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) throw new Error("FINNHUB_API_KEY missing");
  if (inst.market !== "stocks") throw new Error("Finnhub fallback supports stocks only");
  const cacheKey = `fh:quote:${inst.symbol}`;
  const hit = CACHE.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value as Quote;

  const q = await fetchJson<FinnhubQuoteResponse>(
    `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(inst.symbol)}&token=${encodeURIComponent(key)}`,
  );
  if (!q.c || !Number.isFinite(q.c)) throw new Error("Finnhub quote unavailable");
  const price = roundTo(q.c, inst.decimals);
  const prevClose = q.pc || price;
  const change = roundTo(price - prevClose, inst.decimals);
  const quote: Quote = {
    symbol: inst.symbol,
    name: inst.name,
    market: inst.market,
    price,
    prevClose: roundTo(prevClose, inst.decimals),
    change,
    changePct: Number((q.dp ?? ((price - prevClose) / prevClose) * 100).toFixed(2)),
    dayHigh: roundTo(q.h || price, inst.decimals),
    dayLow: roundTo(q.l || price, inst.decimals),
    volume: Math.round(inst.liquidity * (0.85 + (Math.abs(q.dp ?? 0) % 5) / 20)),
    decimals: inst.decimals,
    prefix: inst.prefix,
    source: FINNHUB_PROVIDER,
    dataMode: "delayed",
    provider: FINNHUB_PROVIDER,
  };
  CACHE.set(cacheKey, { expires: Date.now() + 180_000, value: quote });
  return quote;
}
