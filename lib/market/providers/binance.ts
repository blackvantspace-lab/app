import type { Candle, Instrument, Quote, Timeframe } from "@/lib/types";

export const BINANCE_PROVIDER = "Binance" as const;

// Spot USDT pairs, each verified against the public market-data API. Symbols
// not listed here are never sent to the batch quote endpoint (an unknown pair
// would fail the whole request), so the router falls back cleanly.
const PAIRS: Record<string, string> = {
  BTCUSD: "BTCUSDT",
  ETHUSD: "ETHUSDT",
  SOLUSD: "SOLUSDT",
  BNBUSD: "BNBUSDT",
  XRPUSD: "XRPUSDT",
  ADAUSD: "ADAUSDT",
  DOGEUSD: "DOGEUSDT",
  AVAXUSD: "AVAXUSDT",
  LINKUSD: "LINKUSDT",
  DOTUSD: "DOTUSDT",
  TRXUSD: "TRXUSDT",
  LTCUSD: "LTCUSDT",
  BCHUSD: "BCHUSDT",
  UNIUSD: "UNIUSDT",
  ATOMUSD: "ATOMUSDT",
  NEARUSD: "NEARUSDT",
  APTUSD: "APTUSDT",
  ARBUSD: "ARBUSDT",
  OPUSD: "OPUSDT",
  SUIUSD: "SUIUSDT",
};

const INTERVALS: Record<Timeframe, string> = { "1H": "1h", "4H": "4h", "1D": "1d" };

function restBase(): string {
  return process.env.BINANCE_REST_BASE || process.env.BINANCE_BASE_URL || "https://data-api.binance.vision";
}

export function binanceWsBase(): string {
  return process.env.NEXT_PUBLIC_BINANCE_WS_BASE || process.env.BINANCE_WS_BASE || "wss://data-stream.binance.vision";
}

export function isBinanceSupported(symbol: string): boolean {
  return Boolean(PAIRS[symbol.toUpperCase()]);
}

export function binancePair(symbol: string): string | null {
  return PAIRS[symbol.toUpperCase()] ?? null;
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

async function fetchJson<T>(url: string, timeoutMs = 7000): Promise<T> {
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Binance ${res.status}`);
  return (await res.json()) as T;
}

export async function getBinanceHistory(inst: Instrument, tf: Timeframe, limit: number): Promise<Candle[]> {
  const pair = binancePair(inst.symbol);
  if (!pair) throw new Error(`Unsupported Binance symbol: ${inst.symbol}`);
  const safeLimit = Math.max(60, Math.min(limit, 500));
  const url = `${restBase()}/api/v3/klines?symbol=${pair}&interval=${INTERVALS[tf]}&limit=${safeLimit}`;
  const rows = await fetchJson<unknown[][]>(url);
  if (!Array.isArray(rows) || rows.length < 2) throw new Error("Not enough Binance candles");
  return rows
    .map((r) => ({
      time: Number(r[0]),
      open: Number(r[1]),
      high: Number(r[2]),
      low: Number(r[3]),
      close: Number(r[4]),
      volume: Number(r[7] ?? r[5]),
    }))
    .filter((c) => Number.isFinite(c.close) && c.time > 0);
}

interface BinanceTicker {
  symbol: string;
  lastPrice: string;
  openPrice: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
}

function quoteFromTicker(inst: Instrument, t: BinanceTicker): Quote {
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
    dayHigh: roundTo(Number(t.highPrice) || price, inst.decimals),
    dayLow: roundTo(Number(t.lowPrice) || price, inst.decimals),
    volume: Math.round(Number(t.quoteVolume) || 0),
    decimals: inst.decimals,
    prefix: inst.prefix,
    source: BINANCE_PROVIDER,
    dataMode: "live",
    provider: BINANCE_PROVIDER,
    updatedAt: Date.now(),
  };
}

export async function getBinanceQuotes(insts: Instrument[]): Promise<Quote[]> {
  const eligible = insts.filter((i) => isBinanceSupported(i.symbol));
  if (!eligible.length) return [];
  const params = encodeURIComponent(JSON.stringify(eligible.map((i) => binancePair(i.symbol))));
  const rows = await fetchJson<BinanceTicker[]>(`${restBase()}/api/v3/ticker/24hr?symbols=${params}`);
  const byPair = new Map(rows.map((r) => [r.symbol, r]));
  return eligible.flatMap((inst) => {
    const ticker = byPair.get(binancePair(inst.symbol) as string);
    return ticker ? [quoteFromTicker(inst, ticker)] : [];
  });
}

export async function getBinanceQuote(inst: Instrument): Promise<Quote> {
  const pair = binancePair(inst.symbol);
  if (!pair) throw new Error(`Unsupported Binance symbol: ${inst.symbol}`);
  const ticker = await fetchJson<BinanceTicker>(`${restBase()}/api/v3/ticker/24hr?symbol=${pair}`);
  if (!ticker || !ticker.lastPrice) throw new Error("Binance quote unavailable");
  return quoteFromTicker(inst, ticker);
}

export function subscribeBinanceKline(
  symbol: string,
  tf: Timeframe,
  onCandle: (candle: Candle) => void,
  onError?: (error: Error) => void,
): () => void {
  const pair = binancePair(symbol);
  if (!pair || typeof WebSocket === "undefined") return () => {};
  const ws = new WebSocket(`${binanceWsBase()}/ws/${pair.toLowerCase()}@kline_${INTERVALS[tf]}`);
  ws.onmessage = (event) => {
    try {
      const payload = JSON.parse(String(event.data)) as {
        k?: { t: number; o: string; h: string; l: string; c: string; v: string; x: boolean };
      };
      if (!payload.k) return;
      onCandle({
        time: Number(payload.k.t),
        open: Number(payload.k.o),
        high: Number(payload.k.h),
        low: Number(payload.k.l),
        close: Number(payload.k.c),
        volume: Number(payload.k.v),
      });
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error("Invalid Binance message"));
    }
  };
  ws.onerror = () => onError?.(new Error("Binance WebSocket error"));
  return () => {
    try {
      ws.close();
    } catch {
      // ignore close errors
    }
  };
}
