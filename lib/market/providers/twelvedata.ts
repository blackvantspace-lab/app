import { unstable_cache } from "next/cache";
import type { Candle, Instrument, Quote } from "@/lib/types";

export const TWELVEDATA_PROVIDER = "TwelveData" as const;

const INTERVALS = { "1H": "1h", "4H": "4h", "1D": "1day" } as const;
type TwelveGlobals = {
  __bvTwelveCache?: Map<string, { expires: number; value: unknown }>;
  __bvTwelveInflight?: Map<string, Promise<Candle[]>>;
  __bvTwelveRequests?: number[];
};
const twelveGlobals = globalThis as unknown as TwelveGlobals;
const CACHE = twelveGlobals.__bvTwelveCache ?? new Map<string, { expires: number; value: unknown }>();
const INFLIGHT = twelveGlobals.__bvTwelveInflight ?? new Map<string, Promise<Candle[]>>();
const REQUEST_TIMES = twelveGlobals.__bvTwelveRequests ?? [];
twelveGlobals.__bvTwelveCache = CACHE;
twelveGlobals.__bvTwelveInflight = INFLIGHT;
twelveGlobals.__bvTwelveRequests = REQUEST_TIMES;
const WINDOW_MS = 60_000;
// The free tier allows 8 credits/minute. Keep a conservative per-instance budget so
// server-rendered pages and API routes across function instances never exhaust it.
const MAX_PER_MINUTE = Number(process.env.TWELVEDATA_RATE_LIMIT_PER_MIN ?? 2) || 2;
const TWELVE_TTL_MS = 120_000;
const TWELVE_SERIES_SIZE = 260;
const TWELVE_REVALIDATE_SECONDS = 120;
const STALE_GRACE_MS = 30_000;

export function getTwelveDataKey(): string | undefined {
  // Server-only env; never read through NEXT_PUBLIC_* and never expose to client components.
  return process.env.TWELVEDATA_API_KEY || process.env.TWELVE_DATA_API_KEY;
}

export function hasTwelveDataKey(): boolean {
  return Boolean(getTwelveDataKey());
}

function allowRequest(): boolean {
  const now = Date.now();
  while (REQUEST_TIMES.length && now - REQUEST_TIMES[0] > WINDOW_MS) REQUEST_TIMES.shift();
  if (REQUEST_TIMES.length >= MAX_PER_MINUTE) return false;
  REQUEST_TIMES.push(now);
  return true;
}

const FOREX_SYMBOL_MAP: Record<string, string> = {
  EURUSD: "EUR/USD",
  GBPUSD: "GBP/USD",
  USDJPY: "USD/JPY",
  AUDUSD: "AUD/USD",
  USDCAD: "USD/CAD",
  XAUUSD: "XAU/USD",
};

export function toTwelveDataSymbol(inst: Pick<Instrument, "symbol" | "market">): string {
  if (inst.market === "forex") {
    return FOREX_SYMBOL_MAP[inst.symbol.toUpperCase()] ?? inst.symbol;
  }
  // Stocks use the same ticker on Twelve Data: AAPL, MSFT, NVDA, TSLA, META, GOOGL, AMZN, SPY, QQQ, AMD, NFLX.
  return inst.symbol.toUpperCase();
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

interface TwelveSeries {
  values?: Array<{ datetime: string; open: string; high: string; low: string; close: string; volume?: string }>;
}

async function fetchTwelveSeries(inst: Instrument, tf: keyof typeof INTERVALS): Promise<Candle[]> {
  const key = getTwelveDataKey();
  if (!key) throw new Error("TWELVEDATA_API_KEY missing");
  if (!allowRequest()) throw new Error("TwelveData local budget reached");

  const symbol = toTwelveDataSymbol(inst);
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${INTERVALS[tf]}&outputsize=${TWELVE_SERIES_SIZE}&timezone=UTC&apikey=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`TwelveData HTTP ${res.status}`);
  const data = (await res.json()) as TwelveSeries & { status?: string; code?: number; message?: string };
  if (data && (data.status === "error" || data.code === 429 || data.code === 401 || data.code === 403)) {
    throw new Error(`TwelveData ${data.code ?? data.status}: ${data.message ?? "error"}`);
  }
  if (!data.values || data.values.length < 20) throw new Error("Not enough TwelveData candles");

  const candles = data.values
    .map((v) => {
      const iso = v.datetime.includes(" ") ? `${v.datetime.replace(" ", "T")}Z` : `${v.datetime}T00:00:00Z`;
      return {
        time: Date.parse(iso),
        open: Number(v.open),
        high: Number(v.high),
        low: Number(v.low),
        close: Number(v.close),
        volume: Number(v.volume ?? 0) || inst.liquidity / 24,
      };
    })
    .filter((c) => Number.isFinite(c.time) && Number.isFinite(c.close))
    .sort((a, b) => a.time - b.time);

  if (candles.length < 20) throw new Error("Not enough valid TwelveData candles");
  return candles;
}

// Cross-request server cache (Next Data Cache) to stay well under the free-tier daily/minute limits.
const getCachedTwelveSeries = unstable_cache(
  async (inst: Instrument, tf: keyof typeof INTERVALS) => fetchTwelveSeries(inst, tf),
  ["blackvant-twelve-data-series-v1"],
  { revalidate: TWELVE_REVALIDATE_SECONDS },
);

export async function getTwelveHistory(inst: Instrument, tf: keyof typeof INTERVALS, limit: number): Promise<Candle[]> {
  if (!getTwelveDataKey()) throw new Error("TWELVEDATA_API_KEY missing");
  const cacheKey = `td:hist:${inst.symbol}:${tf}`;
  const hit = CACHE.get(cacheKey);
  let candles: Candle[];
  if (hit && hit.expires > Date.now()) {
    candles = hit.value as Candle[];
  } else {
    try {
      const flightKey = `${inst.symbol}:${tf}`;
      let pending = INFLIGHT.get(flightKey);
      if (!pending) {
        pending = getCachedTwelveSeries(inst, tf).finally(() => INFLIGHT.delete(flightKey));
        INFLIGHT.set(flightKey, pending);
      }
      candles = await pending;
      CACHE.set(cacheKey, { expires: Date.now() + TWELVE_TTL_MS, value: candles });
    } catch (error) {
      // Serve the last known delayed series briefly instead of dropping straight to demo.
      if (hit) {
        CACHE.set(cacheKey, { expires: Date.now() + STALE_GRACE_MS, value: hit.value });
        return (hit.value as Candle[]).slice(-Math.max(20, Math.min(limit, TWELVE_SERIES_SIZE)));
      }
      throw error;
    }
  }
  const safeLimit = Math.max(20, Math.min(limit, TWELVE_SERIES_SIZE));
  return candles.slice(-safeLimit);
}

/**
 * Quotes for forex/stocks are derived from the cached daily series, so quote and
 * history requests share one Twelve Data credit instead of calling a separate API.
 */
export async function getTwelveQuote(inst: Instrument): Promise<Quote> {
  if (!getTwelveDataKey()) throw new Error("TWELVEDATA_API_KEY missing");
  const cacheKey = `td:quote:${inst.symbol}`;
  const hit = CACHE.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value as Quote;

  const candles = await getTwelveHistory(inst, "1D", TWELVE_SERIES_SIZE);
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2] ?? last;
  const price = roundTo(last.close, inst.decimals);
  const prevClose = roundTo(prev.close, inst.decimals);
  const change = roundTo(price - prevClose, inst.decimals);
  const quote: Quote = {
    symbol: inst.symbol,
    name: inst.name,
    market: inst.market,
    price,
    prevClose,
    change,
    changePct: Number((((price - prevClose) / (prevClose || price)) * 100).toFixed(2)),
    dayHigh: roundTo(last.high, inst.decimals),
    dayLow: roundTo(last.low, inst.decimals),
    volume: Math.round(last.volume || 0),
    decimals: inst.decimals,
    prefix: inst.prefix,
    source: TWELVEDATA_PROVIDER,
    dataMode: "delayed",
    provider: TWELVEDATA_PROVIDER,
    updatedAt: Date.now(),
  };
  CACHE.set(cacheKey, { expires: Date.now() + TWELVE_TTL_MS, value: quote });
  return quote;
}
