import { unstable_cache } from "next/cache";
import type { Candle, Instrument, Quote, Timeframe } from "@/lib/types";

export const FINNHUB_PROVIDER = "Finnhub" as const;

const RESOLUTION: Record<Timeframe, string> = { "1H": "60", "4H": "240", "1D": "D" };
const CACHE = new Map<string, { expires: number; value: unknown }>();
const FINNHUB_TTL_MS = 120_000;

const FOREX_FINNHUB_MAP: Record<string, string> = {
  EURUSD: "OANDA:EUR_USD",
  GBPUSD: "OANDA:GBP_USD",
  USDJPY: "OANDA:USD_JPY",
  AUDUSD: "OANDA:AUD_USD",
  USDCAD: "OANDA:USD_CAD",
  XAUUSD: "OANDA:XAU_USD",
};

const CRYPTO_FINNHUB_MAP: Record<string, string> = {
  BTCUSD: "BINANCE:BTCUSDT",
  ETHUSD: "BINANCE:ETHUSDT",
  SOLUSD: "BINANCE:SOLUSDT",
  BNBUSD: "BINANCE:BNBUSDT",
  XRPUSD: "BINANCE:XRPUSDT",
};

export function hasFinnhubKey(): boolean {
  return Boolean(process.env.FINNHUB_API_KEY);
}

export function isFinnhubSupported(inst: Pick<Instrument, "symbol" | "market">): boolean {
  if (inst.market === "stocks") return true;
  if (inst.market === "crypto") return Boolean(CRYPTO_FINNHUB_MAP[inst.symbol.toUpperCase()]);
  if (inst.market === "forex") return Boolean(FOREX_FINNHUB_MAP[inst.symbol.toUpperCase()]);
  return false;
}

function finnhubSymbol(inst: Instrument): string | null {
  if (inst.market === "stocks") return inst.symbol.toUpperCase();
  if (inst.market === "crypto") return CRYPTO_FINNHUB_MAP[inst.symbol.toUpperCase()] ?? null;
  if (inst.market === "forex") return FOREX_FINNHUB_MAP[inst.symbol.toUpperCase()] ?? null;
  return null;
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

async function fetchJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`);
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

async function fetchFinnhubSeries(inst: Instrument, tf: Timeframe, limit: number): Promise<Candle[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) throw new Error("FINNHUB_API_KEY missing");
  const symbol = finnhubSymbol(inst);
  if (!symbol) throw new Error(`Finnhub unsupported symbol: ${inst.symbol}`);

  const step = tf === "1D" ? 86_400 : tf === "4H" ? 4 * 3_600 : 3_600;
  const to = Math.floor(Date.now() / 1000);
  const from = to - step * Math.max(60, Math.min(limit, 500));
  const path =
    inst.market === "stocks" ? "stock" : inst.market === "crypto" ? "crypto" : "forex";
  const url = `https://finnhub.io/api/v1/${path}/candle?symbol=${encodeURIComponent(symbol)}&resolution=${RESOLUTION[tf]}&from=${from}&to=${to}&token=${encodeURIComponent(key)}`;
  const data = await fetchJson<FinnhubCandles>(url);
  if (data.s !== "ok" || !data.t || !data.c || data.c.length < 20) {
    throw new Error(`Finnhub candle unavailable: ${data.s ?? "unknown"}`);
  }
  const candles = data.t
    .map((t, i) => ({
      time: t * 1000,
      open: data.o?.[i] ?? data.c![i],
      high: data.h?.[i] ?? data.c![i],
      low: data.l?.[i] ?? data.c![i],
      close: data.c![i],
      volume: data.v?.[i] ?? inst.liquidity / 24,
    }))
    .filter((c) => Number.isFinite(c.close))
    .sort((a, b) => a.time - b.time);
  if (candles.length < 20) throw new Error("Not enough valid Finnhub candles");
  return candles;
}

const getCachedFinnhubSeries = unstable_cache(
  async (inst: Instrument, tf: Timeframe, limit: number) => fetchFinnhubSeries(inst, tf, limit),
  ["blackvant-finnhub-series-v1"],
  { revalidate: 120 },
);

export async function getFinnhubHistory(inst: Instrument, tf: Timeframe, limit: number): Promise<Candle[]> {
  if (!process.env.FINNHUB_API_KEY) throw new Error("FINNHUB_API_KEY missing");
  const cacheKey = `fh:hist:${inst.symbol}:${tf}`;
  const hit = CACHE.get(cacheKey);
  let candles: Candle[];
  if (hit && hit.expires > Date.now()) {
    candles = hit.value as Candle[];
  } else {
    candles = await getCachedFinnhubSeries(inst, tf, 260);
    CACHE.set(cacheKey, { expires: Date.now() + FINNHUB_TTL_MS, value: candles });
  }
  const safeLimit = Math.max(20, Math.min(limit, 260));
  return candles.slice(-safeLimit);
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
  const cacheKey = `fh:quote:${inst.symbol}`;
  const hit = CACHE.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value as Quote;

  const symbol = finnhubSymbol(inst);
  if (!symbol) throw new Error(`Finnhub unsupported symbol: ${inst.symbol}`);

  let price = 0;
  let prevClose = 0;
  let high = 0;
  let low = 0;
  let changePct = 0;
  try {
    const q = await fetchJson<FinnhubQuoteResponse>(
      `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(key)}`,
    );
    price = Number(q.c) || 0;
    prevClose = Number(q.pc) || price;
    high = Number(q.h) || price;
    low = Number(q.l) || price;
    changePct = Number(q.dp ?? 0);
  } catch {
    price = 0;
  }

  if (price <= 0) {
    // Fall back to the cached candle series when the quote endpoint is unavailable for this asset class.
    const candles = await getFinnhubHistory(inst, "1D", 60);
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2] ?? last;
    price = last.close;
    prevClose = prev.close;
    high = last.high;
    low = last.low;
    changePct = prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0;
  }

  const roundedPrice = roundTo(price, inst.decimals);
  const roundedPrev = roundTo(prevClose || price, inst.decimals);
  const change = roundTo(roundedPrice - roundedPrev, inst.decimals);
  const quote: Quote = {
    symbol: inst.symbol,
    name: inst.name,
    market: inst.market,
    price: roundedPrice,
    prevClose: roundedPrev,
    change,
    changePct: Number((Number.isFinite(changePct) ? changePct : 0).toFixed(2)),
    dayHigh: roundTo(high || roundedPrice, inst.decimals),
    dayLow: roundTo(low || roundedPrice, inst.decimals),
    volume: Math.round(inst.liquidity * (0.85 + (Math.abs(changePct || 0) % 5) / 20)),
    decimals: inst.decimals,
    prefix: inst.prefix,
    source: FINNHUB_PROVIDER,
    dataMode: "delayed",
    provider: FINNHUB_PROVIDER,
  };
  CACHE.set(cacheKey, { expires: Date.now() + FINNHUB_TTL_MS, value: quote });
  return quote;
}
