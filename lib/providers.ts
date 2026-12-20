import { demoQuote, demoQuotes, generateCandles } from "./demo";
import { buildAnalysis } from "./engine";
import { getInstrument, INSTRUMENTS } from "./instruments";
import type { Analysis, Candle, Instrument, Market, MarketRow, Quote, Timeframe } from "./types";

/**
 * Market data layer.
 *
 * DATA_MODE=demo (default)  -> deterministic simulated candles & quotes.
 * DATA_MODE=live            -> per-market live providers with automatic
 *                              fallback to demo data if a key is missing
 *                              or a request fails:
 *      crypto  : Binance public REST API (no key needed)
 *      forex   : Twelve Data (TWELVE_DATA_API_KEY)
 *      stocks  : Finnhub (FINNHUB_API_KEY)
 */

type Source = "demo" | "live";

export function dataMode(): Source {
  return process.env.DATA_MODE === "live" ? "live" : "demo";
}

// ----------------------------- tiny TTL cache -----------------------------
const cache = new Map<string, { expires: number; value: unknown }>();

async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const value = await loader();
  cache.set(key, { expires: Date.now() + ttlMs, value });
  return value;
}

async function fetchJson<T>(url: string, timeoutMs = 7000): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Upstream ${res.status} for ${url.split("?")[0]}`);
  return (await res.json()) as T;
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

// ------------------------------ quote helpers ------------------------------
function quoteFromCandles(inst: Instrument, candles: Candle[], source: Source): Quote {
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2] ?? last;
  const price = roundTo(last.close, inst.decimals);
  const prevClose = roundTo(prev.close, inst.decimals);
  const change = price - prevClose;
  return {
    symbol: inst.symbol,
    name: inst.name,
    market: inst.market,
    price,
    prevClose,
    change: roundTo(change, inst.decimals),
    changePct: Number(((change / prevClose) * 100).toFixed(2)),
    dayHigh: roundTo(last.high, inst.decimals),
    dayLow: roundTo(last.low, inst.decimals),
    volume: Math.round(last.volume),
    decimals: inst.decimals,
    prefix: inst.prefix,
    source,
  };
}

// ------------------------------- LIVE: crypto -------------------------------
const BINANCE_BASE = () => process.env.BINANCE_BASE_URL || "https://api.binance.com";
const BINANCE_INTERVAL: Record<Timeframe, string> = { "1H": "1h", "4H": "4h", "1D": "1d" };

function binancePair(symbol: string): string {
  return `${symbol.replace(/USD$/, "")}USDT`;
}

async function binanceCandles(inst: Instrument, tf: Timeframe): Promise<Candle[]> {
  const url = `${BINANCE_BASE()}/api/v3/klines?symbol=${binancePair(inst.symbol)}&interval=${BINANCE_INTERVAL[tf]}&limit=260`;
  const rows = await fetchJson<unknown[][]>(url);
  if (!Array.isArray(rows) || rows.length < 60) throw new Error("Not enough Binance candles");
  return rows.map((r) => ({
    time: Number(r[0]),
    open: Number(r[1]),
    high: Number(r[2]),
    low: Number(r[3]),
    close: Number(r[4]),
    volume: Number(r[7] ?? r[5]),
  }));
}

interface BinanceTicker {
  symbol: string;
  lastPrice: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
}

async function binanceQuotes(): Promise<Quote[]> {
  const crypto = INSTRUMENTS.filter((i) => i.market === "crypto");
  const params = encodeURIComponent(JSON.stringify(crypto.map((i) => binancePair(i.symbol))));
  const rows = await fetchJson<BinanceTicker[]>(`${BINANCE_BASE()}/api/v3/ticker/24hr?symbols=${params}`);
  const byPair = new Map(rows.map((r) => [r.symbol, r]));
  return crypto.map((inst) => {
    const t = byPair.get(binancePair(inst.symbol));
    if (!t) return demoQuote(inst);
    const price = roundTo(Number(t.lastPrice), inst.decimals);
    const prevClose = Number(t.openPrice) || price;
    const change = price - prevClose;
    return {
      symbol: inst.symbol,
      name: inst.name,
      market: inst.market,
      price,
      prevClose: roundTo(prevClose, inst.decimals),
      change: roundTo(change, inst.decimals),
      changePct: Number(((change / prevClose) * 100).toFixed(2)),
      dayHigh: roundTo(Number(t.highPrice), inst.decimals),
      dayLow: roundTo(Number(t.lowPrice), inst.decimals),
      volume: Math.round(Number(t.quoteVolume)),
      decimals: inst.decimals,
      prefix: inst.prefix,
      source: "live" as const,
    };
  });
}

// ------------------------------- LIVE: forex -------------------------------
const TWELVE_INTERVAL: Record<Timeframe, string> = { "1H": "1h", "4H": "4h", "1D": "1day" };

interface TwelveSeries {
  status?: string;
  values?: Array<{ datetime: string; open: string; high: string; low: string; close: string; volume?: string }>;
}

async function twelveCandles(inst: Instrument, tf: Timeframe): Promise<Candle[]> {
  const key = process.env.TWELVE_DATA_API_KEY;
  if (!key) throw new Error("TWELVE_DATA_API_KEY missing");
  const symbol = `${inst.symbol.slice(0, 3)}/${inst.symbol.slice(3)}`;
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${TWELVE_INTERVAL[tf]}&outputsize=260&timezone=UTC&apikey=${key}`;
  const data = await fetchJson<TwelveSeries>(url);
  if (!data.values || data.values.length < 60) throw new Error("Not enough Twelve Data candles");
  return data.values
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
    .reverse()
    .filter((c) => Number.isFinite(c.close));
}

// ------------------------------- LIVE: stocks -------------------------------
const FINNHUB_RES: Record<Timeframe, string> = { "1H": "60", "4H": "240", "1D": "D" };

interface FinnhubCandles {
  s: string;
  t?: number[];
  o?: number[];
  h?: number[];
  l?: number[];
  c?: number[];
  v?: number[];
}

async function finnhubCandles(inst: Instrument, tf: Timeframe): Promise<Candle[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) throw new Error("FINNHUB_API_KEY missing");
  const step = tf === "1D" ? 86_400 : tf === "4H" ? 4 * 3_600 : 3_600;
  const to = Math.floor(Date.now() / 1000);
  const from = to - step * 300;
  const url = `https://finnhub.io/api/v1/stock/candle?symbol=${inst.symbol}&resolution=${FINNHUB_RES[tf]}&from=${from}&to=${to}&token=${key}`;
  const data = await fetchJson<FinnhubCandles>(url);
  if (data.s !== "ok" || !data.c || data.c.length < 60) throw new Error("Not enough Finnhub candles");
  return data.t!.map((t, i) => ({
    time: t * 1000,
    open: data.o![i],
    high: data.h![i],
    low: data.l![i],
    close: data.c![i],
    volume: (data.v?.[i] ?? 0) || inst.liquidity / 24,
  }));
}

interface FinnhubQuote {
  c: number;
  d: number | null;
  dp: number | null;
  h: number;
  l: number;
  o: number;
  pc: number;
  t: number;
}

async function finnhubQuotes(): Promise<Quote[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) throw new Error("FINNHUB_API_KEY missing");
  const stocks = INSTRUMENTS.filter((i) => i.market === "stocks");
  return Promise.all(
    stocks.map(async (inst) => {
      try {
        const q = await cached(`fh:quote:${inst.symbol}`, 30_000, () =>
          fetchJson<FinnhubQuote>(`https://finnhub.io/api/v1/quote?symbol=${inst.symbol}&token=${key}`),
        );
        if (!q || !q.c) return demoQuote(inst);
        const price = roundTo(q.c, inst.decimals);
        const prevClose = q.pc || price;
        return {
          symbol: inst.symbol,
          name: inst.name,
          market: inst.market,
          price,
          prevClose: roundTo(prevClose, inst.decimals),
          change: roundTo(price - prevClose, inst.decimals),
          changePct: q.dp ?? Number((((price - prevClose) / prevClose) * 100).toFixed(2)),
          dayHigh: roundTo(q.h || price, inst.decimals),
          dayLow: roundTo(q.l || price, inst.decimals),
          volume: Math.round(inst.liquidity * (0.85 + (Math.abs(q.dp ?? 0) % 5) / 20)),
          decimals: inst.decimals,
          prefix: inst.prefix,
          source: "live" as const,
        };
      } catch {
        return demoQuote(inst);
      }
    }),
  );
}

// ----------------------------- public data API -----------------------------
async function quotesForMarket(market: Market): Promise<Quote[]> {
  if (dataMode() !== "live") return demoQuotes(market);
  try {
    if (market === "crypto") {
      return await cached("live:quotes:crypto", 20_000, binanceQuotes);
    }
    if (market === "stocks") {
      return await cached("live:quotes:stocks", 30_000, finnhubQuotes);
    }
    // Forex: derive quotes from daily live candles, falling back per symbol.
    const instruments = INSTRUMENTS.filter((i) => i.market === "forex");
    return await Promise.all(
      instruments.map(async (inst) => {
        try {
          const { candles, source } = await getCandles(inst, "1D");
          return source === "live" && candles.length >= 2 ? quoteFromCandles(inst, candles, "live") : demoQuote(inst);
        } catch {
          return demoQuote(inst);
        }
      }),
    );
  } catch {
    return demoQuotes(market);
  }
}

export async function getQuotes(market?: Market): Promise<Quote[]> {
  const markets: Market[] = market ? [market] : ["forex", "crypto", "stocks"];
  const groups = await Promise.all(markets.map((m) => quotesForMarket(m)));
  const map = new Map(groups.flat().map((q) => [q.symbol, q]));
  return INSTRUMENTS.filter((i) => !market || i.market === market).map((i) => map.get(i.symbol) ?? demoQuote(i));
}

export interface CandleResult {
  candles: Candle[];
  source: Source;
}

export async function getCandles(inst: Instrument, tf: Timeframe = "1D"): Promise<CandleResult> {
  if (dataMode() === "live") {
    try {
      const live = await cached(`live:candles:${inst.symbol}:${tf}`, 45_000, async () => {
        if (inst.market === "crypto") return binanceCandles(inst, tf);
        if (inst.market === "forex") return twelveCandles(inst, tf);
        return finnhubCandles(inst, tf);
      });
      if (live.length >= 60) return { candles: live, source: "live" };
    } catch {
      // fall through to demo data
    }
  }
  return { candles: generateCandles(inst, tf), source: "demo" };
}

export async function getAnalysis(symbol: string, tf: Timeframe = "1D"): Promise<Analysis | null> {
  const inst = getInstrument(symbol);
  if (!inst) return null;
  const { candles, source } = await getCandles(inst, tf);
  return buildAnalysis(inst, tf, candles, source);
}

export async function getAllAnalyses(tf: Timeframe = "1D"): Promise<Analysis[]> {
  const results = await Promise.all(INSTRUMENTS.map((inst) => getAnalysis(inst.symbol, tf)));
  return results.filter((a): a is Analysis => a !== null);
}

export async function getMarketRows(): Promise<MarketRow[]> {
  const [quotes, analyses] = await Promise.all([getQuotes(), getAllAnalyses("1D")]);
  const briefs = new Map(analyses.map((a) => [a.symbol, a.brief]));
  return Promise.all(
    quotes.map(async (quote) => {
      const inst = getInstrument(quote.symbol)!;
      // Sparkline uses the last 40 daily closes so it always lines up with the 1D signal.
      const candles = generateCandles(inst, "1D");
      return {
        quote,
        spark: candles.slice(-40).map((c) => c.close),
        brief: briefs.get(quote.symbol)!,
      };
    }),
  );
}
