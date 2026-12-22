import type { Candle, Instrument, Quote } from "@/lib/types";

export const TWELVEDATA_PROVIDER = "TwelveData" as const;

const INTERVALS = { "1H": "1h", "4H": "4h", "1D": "1day" } as const;
const CACHE = new Map<string, { expires: number; value: unknown }>();
const REQUEST_TIMES: number[] = [];
const WINDOW_MS = 60_000;
const MAX_PER_MINUTE = Number(process.env.TWELVEDATA_RATE_LIMIT_PER_MIN ?? 7) || 7;

export function getTwelveDataKey(): string | undefined {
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

const TWELVE_TTL_MS = 120_000;

function twelveSymbol(inst: Instrument): string {
  return toTwelveDataSymbol(inst);
}

async function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  if (!allowRequest()) throw new Error("TwelveData rate limit budget reached");
  const res = await fetch(url, {
    next: { revalidate: 120 },
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`TwelveData ${res.status}`);
  const data = (await res.json()) as T & { status?: string; code?: number; message?: string };
  if (data && (data.status === "error" || data.code === 429 || data.code === 401 || data.code === 403)) {
    throw new Error(data.message || `TwelveData error ${data.code ?? data.status}`);
  }
  return data;
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

interface TwelveSeries {
  values?: Array<{ datetime: string; open: string; high: string; low: string; close: string; volume?: string }>;
}

export async function getTwelveHistory(inst: Instrument, tf: keyof typeof INTERVALS, limit: number): Promise<Candle[]> {
  const key = getTwelveDataKey();
  if (!key) throw new Error("TWELVEDATA_API_KEY missing");
  const cacheKey = `td:hist:${inst.symbol}:${tf}:${limit}`;
  const hit = CACHE.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value as Candle[];

  const safeLimit = Math.max(60, Math.min(limit, 500));
  const symbol = twelveSymbol(inst);
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${INTERVALS[tf]}&outputsize=${safeLimit}&timezone=UTC&apikey=${encodeURIComponent(key)}`;
  const data = await fetchJson<TwelveSeries>(url);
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
  CACHE.set(cacheKey, { expires: Date.now() + TWELVE_TTL_MS, value: candles });
  return candles;
}

interface TwelveQuote {
  close?: string;
  previous_close?: string;
  open?: string;
  high?: string;
  low?: string;
  volume?: string;
  change?: string;
  percent_change?: string;
}

export async function getTwelveQuote(inst: Instrument): Promise<Quote> {
  const key = getTwelveDataKey();
  if (!key) throw new Error("TWELVEDATA_API_KEY missing");
  const cacheKey = `td:quote:${inst.symbol}`;
  const hit = CACHE.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value as Quote;

  const symbol = twelveSymbol(inst);
  const url = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(key)}`;
  const data = await fetchJson<TwelveQuote>(url);
  const price = Number(data.close);
  if (!Number.isFinite(price) || price <= 0) throw new Error("TwelveData quote unavailable");
  const prevClose = Number(data.previous_close) || Number(data.open) || price;
  const change = Number(data.change ?? price - prevClose);
  const pct = Number(data.percent_change ?? ((price - prevClose) / prevClose) * 100);
  const quote: Quote = {
    symbol: inst.symbol,
    name: inst.name,
    market: inst.market,
    price: roundTo(price, inst.decimals),
    prevClose: roundTo(prevClose, inst.decimals),
    change: roundTo(change, inst.decimals),
    changePct: Number((Number.isFinite(pct) ? pct : 0).toFixed(2)),
    dayHigh: roundTo(Number(data.high) || price, inst.decimals),
    dayLow: roundTo(Number(data.low) || price, inst.decimals),
    volume: Math.round(Number(data.volume) || 0),
    decimals: inst.decimals,
    prefix: inst.prefix,
    source: TWELVEDATA_PROVIDER,
    dataMode: "delayed",
    provider: TWELVEDATA_PROVIDER,
  };
  CACHE.set(cacheKey, { expires: Date.now() + TWELVE_TTL_MS, value: quote });
  return quote;
}
