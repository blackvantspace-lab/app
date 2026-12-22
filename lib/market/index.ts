import { demoQuote, generateCandles } from "@/lib/demo";
import { getInstrument, INSTRUMENTS } from "@/lib/instruments";
import type { Instrument, Timeframe } from "@/lib/types";
import type { MarketHistoryResult, ProviderSelection, SymbolInfo } from "./types";
import { getBinanceHistory, getBinanceQuotes, getBinanceQuote, isBinanceSupported } from "./providers/binance";
import { getTwelveHistory, getTwelveQuote, hasTwelveDataKey } from "./providers/twelvedata";
import { getFinnhubHistory, getFinnhubQuote, hasFinnhubKey } from "./providers/finnhub";

export type { DataMode, Candle, Quote, Timeframe, SymbolInfo, ProviderSelection, MarketHistoryResult } from "./types";
export { isBinanceSupported, binancePair, binanceWsBase, subscribeBinanceKline } from "./providers/binance";
export { hasTwelveDataKey } from "./providers/twelvedata";
export { hasFinnhubKey } from "./providers/finnhub";

const CACHE = new Map<string, { expires: number; value: unknown }>();
const CRYPTO_TTL_MS = 15_000;
const DELAYED_TTL_MS = 120_000;
const DEMO_TTL_MS = 60_000;

function ttlForProvider(provider: string): number {
  if (provider === "Binance") return CRYPTO_TTL_MS;
  if (provider === "TwelveData" || provider === "Finnhub") return DELAYED_TTL_MS;
  return DEMO_TTL_MS;
}

async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const hit = CACHE.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const value = await loader();
  CACHE.set(key, { expires: Date.now() + ttlMs, value });
  return value;
}

export const SUPPORTED_TIMEFRAMES: Timeframe[] = ["1H", "4H", "1D"];

export function normalizeTimeframe(input: string | null | undefined): Timeframe | null {
  if (!input) return null;
  const raw = input.trim();
  const normalized = raw.toUpperCase().replace("D", "D");
  if (normalized === "1H" || normalized === "4H" || normalized === "1D") return normalized as Timeframe;
  const lower = raw.toLowerCase();
  if (lower === "1h") return "1H";
  if (lower === "4h") return "4H";
  if (lower === "1d") return "1D";
  return null;
}

/** Returns the selected provider and expected mode for a symbol based on asset class and env availability. */
export function getProvider(symbol: string): ProviderSelection {
  const inst = getInstrument(symbol);
  if (!inst) return { provider: "Demo", mode: "demo" };
  if (inst.market === "crypto") {
    return isBinanceSupported(inst.symbol)
      ? { provider: "Binance", mode: "live" }
      : { provider: "Demo", mode: "demo" };
  }
  if (inst.market === "forex") {
    return hasTwelveDataKey()
      ? { provider: "TwelveData", mode: "delayed" }
      : { provider: "Demo", mode: "demo" };
  }
  if (hasTwelveDataKey()) return { provider: "TwelveData", mode: "delayed" };
  if (hasFinnhubKey()) return { provider: "Finnhub", mode: "delayed" };
  return { provider: "Demo", mode: "demo" };
}

function demoQuoteFor(inst: Instrument) {
  const q = demoQuote(inst);
  return { ...q, source: "Demo", dataMode: "demo" as const, provider: "Demo" };
}

export async function getQuote(symbol: string) {
  const inst = getInstrument(symbol);
  if (!inst) return null;
  const selection = getProvider(inst.symbol);
  return cached(`quote:${inst.symbol}`, ttlForProvider(selection.provider), async () => {
    try {
      if (selection.provider === "Binance") return await getBinanceQuote(inst);
      if (selection.provider === "TwelveData") return await getTwelveQuote(inst);
      if (selection.provider === "Finnhub") return await getFinnhubQuote(inst);
    } catch (err) {
      console.warn("[market:quote] fallback demo", inst.symbol, selection.provider, err instanceof Error ? err.message : String(err));
    }
    return demoQuoteFor(inst);
  });
}

export async function getQuotes(symbols?: string[]) {
  const insts = symbols?.length
    ? symbols.map((s) => getInstrument(s)).filter((i): i is Instrument => Boolean(i))
    : INSTRUMENTS;
  if (!insts.length) return [];

  const result = new Map<string, Awaited<ReturnType<typeof getQuote>>>();
  const binanceInsts = insts.filter(
    (i) => i.market === "crypto" && isBinanceSupported(i.symbol) && getProvider(i.symbol).provider === "Binance",
  );
  if (binanceInsts.length) {
    try {
      const quotes = await getBinanceQuotes(binanceInsts);
      for (const quote of quotes) {
        result.set(quote.symbol, quote);
        CACHE.set(`quote:${quote.symbol}`, { expires: Date.now() + CRYPTO_TTL_MS, value: quote });
      }
    } catch (err) {
      console.warn("[market:quotes] binance fallback demo", err instanceof Error ? err.message : String(err));
    }
  }

  await Promise.all(
    insts.map(async (inst) => {
      if (result.has(inst.symbol)) return;
      if (binanceInsts.some((b) => b.symbol === inst.symbol)) {
        result.set(inst.symbol, demoQuoteFor(inst));
        return;
      }
      result.set(inst.symbol, await getQuote(inst.symbol));
    }),
  );

  return insts.map((inst) => result.get(inst.symbol) ?? demoQuoteFor(inst)).filter(Boolean);
}

export async function getHistory(symbol: string, timeframeInput?: string | null, limit = 260): Promise<MarketHistoryResult> {
  const inst = getInstrument(symbol);
  if (!inst) throw new Error(`Unknown symbol: ${symbol}`);
  const timeframe = normalizeTimeframe(timeframeInput) ?? "1D";
  const safeLimit = Math.max(60, Math.min(Math.floor(limit) || 260, 500));
  const key = `history:${inst.symbol}:${timeframe}:${safeLimit}`;
  const selection = getProvider(inst.symbol);
  return cached(key, ttlForProvider(selection.provider), async () => {
    try {
      if (selection.provider === "Binance") {
        const candles = await getBinanceHistory(inst, timeframe, safeLimit);
        return {
          symbol: inst.symbol,
          timeframe,
          candles,
          dataMode: "live",
          source: "Binance",
          provider: "Binance",
          updatedAt: Date.now(),
        };
      }
      if (selection.provider === "TwelveData") {
        const candles = await getTwelveHistory(inst, timeframe, safeLimit);
        return {
          symbol: inst.symbol,
          timeframe,
          candles,
          dataMode: "delayed",
          source: "TwelveData",
          provider: "TwelveData",
          updatedAt: Date.now(),
        };
      }
      if (selection.provider === "Finnhub") {
        const candles = await getFinnhubHistory(inst, timeframe, safeLimit);
        return {
          symbol: inst.symbol,
          timeframe,
          candles,
          dataMode: "delayed",
          source: "Finnhub",
          provider: "Finnhub",
          updatedAt: Date.now(),
        };
      }
    } catch (err) {
      console.warn("[market:history] fallback demo", inst.symbol, selection.provider, err instanceof Error ? err.message : String(err));
    }
    return {
      symbol: inst.symbol,
      timeframe,
      candles: generateCandles(inst, timeframe, safeLimit),
      dataMode: "demo",
      source: "Demo",
      provider: "Demo",
      updatedAt: Date.now(),
    };
  });
}

export function searchSymbols(query: string): SymbolInfo[] {
  const q = query.trim().toLowerCase();
  return INSTRUMENTS.filter((inst) => {
    if (!q) return true;
    return (
      inst.symbol.toLowerCase().includes(q) ||
      inst.name.toLowerCase().includes(q) ||
      inst.market.toLowerCase().includes(q)
    );
  }).map((inst) => {
    const selection = getProvider(inst.symbol);
    return {
      symbol: inst.symbol,
      name: inst.name,
      market: inst.market,
      decimals: inst.decimals,
      prefix: inst.prefix,
      provider: selection.provider,
      dataMode: selection.mode,
    };
  });
}

/** Conservative summary: never reports live when mixed with demo/delayed data. */
export function summarizeDataMode(modes: Array<"live" | "delayed" | "demo">) {
  const unique = new Set(modes);
  if (unique.size === 0) return "demo" as const;
  if (unique.size === 1) return modes[0];
  if (unique.has("demo")) return "demo" as const;
  if (unique.has("delayed")) return "delayed" as const;
  return "live" as const;
}
