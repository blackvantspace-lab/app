import { unstable_cache } from "next/cache";
import type { Candle, Instrument, Quote, Timeframe } from "@/lib/types";

export const FINNHUB_PROVIDER = "Finnhub" as const;

const RESOLUTION: Record<Timeframe, string> = { "1H": "60", "4H": "240", "1D": "D" };
const FINNHUB_TTL_MS = 120_000;
const UNSUPPORTED_TTL_MS = 10 * 60_000;
type FinnhubGlobals = {
  __bvFinnhubCache?: Map<string, { expires: number; value: unknown }>;
  __bvFinnhubUnsupported?: Map<string, number>;
  __bvFinnhubProbing?: Set<string>;
};
const fhGlobals = globalThis as unknown as FinnhubGlobals;
const UNSUPPORTED = fhGlobals.__bvFinnhubUnsupported ?? new Map<string, number>();
const PROBING = fhGlobals.__bvFinnhubProbing ?? new Set<string>();
const CACHE_MAP = fhGlobals.__bvFinnhubCache ?? new Map<string, { expires: number; value: unknown }>();
fhGlobals.__bvFinnhubUnsupported = UNSUPPORTED;
fhGlobals.__bvFinnhubProbing = PROBING;
fhGlobals.__bvFinnhubCache = CACHE_MAP;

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

function finnhubSymbols(inst: Instrument): string[] {
  if (inst.market === "stocks") return [inst.symbol.toUpperCase()];
  if (inst.market === "crypto") {
    const mapped = CRYPTO_FINNHUB_MAP[inst.symbol.toUpperCase()];
    return mapped ? [mapped] : [];
  }
  if (inst.market === "forex") {
    const primary = FOREX_FINNHUB_MAP[inst.symbol.toUpperCase()];
    if (!primary) return [];
    const alt = primary.startsWith("OANDA:")
      ? primary.replace("OANDA:", "FX:")
      : primary.replace("FX:", "OANDA:");
    return [primary, alt];
  }
  return [];
}

function finnhubSymbol(inst: Instrument): string | null {
  return finnhubSymbols(inst)[0] ?? null;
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
  const symbols = finnhubSymbols(inst);
  if (!symbols.length) throw new Error(`Finnhub unsupported symbol: ${inst.symbol}`);

  const step = tf === "1D" ? 86_400 : tf === "4H" ? 4 * 3_600 : 3_600;
  const to = Math.floor(Date.now() / 1000);
  const from = to - step * Math.max(60, Math.min(limit, 500));
  const path =
    inst.market === "stocks" ? "stock" : inst.market === "crypto" ? "crypto" : "forex";
  const capabilityKey = `${path}:${inst.market}`;
  const unsupportedUntil = UNSUPPORTED.get(capabilityKey) ?? 0;
  if (unsupportedUntil > Date.now()) throw new Error("Finnhub HTTP 403 (endpoint unsupported on this plan)");
  if (unsupportedUntil && unsupportedUntil <= Date.now()) UNSUPPORTED.delete(capabilityKey);
  if (PROBING.has(capabilityKey)) throw new Error("Finnhub probe in progress");
  PROBING.add(capabilityKey);

  try {
  let data: FinnhubCandles | null = null;
  const failures: string[] = [];
  let saw403 = false;
  let saw429 = false;
  for (const symbol of symbols) {
    try {
      const url = `https://finnhub.io/api/v1/${path}/candle?symbol=${encodeURIComponent(symbol)}&resolution=${RESOLUTION[tf]}&from=${from}&to=${to}&token=${encodeURIComponent(key)}`;
      const candidate = await fetchJson<FinnhubCandles>(url);
      if (candidate.s === "ok" && candidate.t && candidate.c && candidate.c.length >= 20) {
        data = candidate;
        break;
      }
      failures.push(candidate.s ?? "empty");
    } catch (error) {
      const message = error instanceof Error ? error.message : "error";
      if (/\b403\b/.test(message)) saw403 = true;
      if (/\b429\b/.test(message)) saw429 = true;
      failures.push(message);
    }
  }
  if (!data || !data.t || !data.c) {
    if (saw429) throw new Error("Finnhub HTTP 429");
    if (saw403) {
      UNSUPPORTED.set(capabilityKey, Date.now() + UNSUPPORTED_TTL_MS);
      throw new Error("Finnhub HTTP 403 (endpoint unsupported on this plan)");
    }
    throw new Error(`Finnhub candle unavailable (${failures.join("; ")})`);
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
  } finally {
    PROBING.delete(capabilityKey);
  }
}

const getCachedFinnhubSeries = unstable_cache(
  async (inst: Instrument, tf: Timeframe, limit: number) => fetchFinnhubSeries(inst, tf, limit),
  ["blackvant-finnhub-series-v1"],
  { revalidate: 120 },
);

export async function getFinnhubHistory(inst: Instrument, tf: Timeframe, limit: number): Promise<Candle[]> {
  if (!process.env.FINNHUB_API_KEY) throw new Error("FINNHUB_API_KEY missing");
  const cacheKey = `fh:hist:${inst.symbol}:${tf}`;
  const hit = CACHE_MAP.get(cacheKey);
  let candles: Candle[];
  if (hit && hit.expires > Date.now()) {
    candles = hit.value as Candle[];
  } else {
    candles = await getCachedFinnhubSeries(inst, tf, 260);
    CACHE_MAP.set(cacheKey, { expires: Date.now() + FINNHUB_TTL_MS, value: candles });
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
  const hit = CACHE_MAP.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value as Quote;

  const symbols = finnhubSymbols(inst);
  if (!symbols.length) throw new Error(`Finnhub unsupported symbol: ${inst.symbol}`);

  let price = 0;
  let prevClose = 0;
  let high = 0;
  let low = 0;
  let changePct = 0;
  let quoteError: unknown = null;
  for (const symbol of symbols) {
    try {
      const q = await fetchJson<FinnhubQuoteResponse>(
        `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(key)}`,
      );
      const candidatePrice = Number(q.c) || 0;
      if (candidatePrice > 0) {
        price = candidatePrice;
        prevClose = Number(q.pc) || candidatePrice;
        high = Number(q.h) || candidatePrice;
        low = Number(q.l) || candidatePrice;
        changePct = Number(q.dp ?? 0);
        quoteError = null;
        break;
      }
    } catch (error) {
      quoteError = error;
      // try the next symbol variant; history fallback handles forex/crypto if quote is unsupported
    }
  }

  if (price <= 0) {
    // Preserve an upstream rate-limit error instead of masking it with a candle 403.
    if (quoteError instanceof Error && /\b429\b/.test(quoteError.message)) throw quoteError;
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
    updatedAt: Date.now(),
  };
  CACHE_MAP.set(cacheKey, { expires: Date.now() + FINNHUB_TTL_MS, value: quote });
  return quote;
}
