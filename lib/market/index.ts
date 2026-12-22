import { getInstrument, INSTRUMENTS } from "@/lib/instruments";
import type { Instrument, Timeframe } from "@/lib/types";
import type { MarketFetchOptions, MarketHistoryResult, ProviderSelection, SymbolInfo } from "./types";
import {
  getRouterHistory,
  getRouterQuote,
  getRouterQuotes,
  resolveProviderSelection,
} from "./router";

export type { DataMode, Candle, Quote, Timeframe, SymbolInfo, ProviderSelection, MarketHistoryResult, MarketFetchOptions } from "./types";
export { isBinanceSupported, binancePair, binanceWsBase, subscribeBinanceKline } from "./providers/binance";
export { toTwelveDataSymbol, hasTwelveDataKey } from "./providers/twelvedata";
export { hasFinnhubKey } from "./providers/finnhub";
export { isProviderCoolingDown, getProviderCooldownRemaining, clearProviderCooldown, PROVIDER_CHAINS } from "./router";

export const SUPPORTED_TIMEFRAMES: Timeframe[] = ["1H", "4H", "1D"];

export function normalizeTimeframe(input: string | null | undefined): Timeframe | null {
  if (!input) return null;
  const raw = input.trim();
  const upper = raw.toUpperCase();
  if (upper === "1H") return "1H";
  if (upper === "4H") return "4H";
  if (upper === "1D") return "1D";
  const lower = raw.toLowerCase();
  if (lower === "1h") return "1H";
  if (lower === "4h") return "4H";
  if (lower === "1d") return "1D";
  return null;
}

/** Returns the selected provider and mode for a symbol, respecting env keys and provider cooldowns. */
export function getProvider(symbol: string): ProviderSelection {
  const inst = getInstrument(symbol);
  if (!inst) return { provider: "Demo", mode: "demo" };
  return resolveProviderSelection(inst);
}

export async function getQuote(symbol: string, options: MarketFetchOptions = {}) {
  const inst = getInstrument(symbol);
  if (!inst) return null;
  return getRouterQuote(inst, options);
}

export async function getQuotes(symbols?: string[], options: MarketFetchOptions = {}) {
  const insts = symbols?.length
    ? symbols.map((s) => getInstrument(s)).filter((i): i is Instrument => Boolean(i))
    : INSTRUMENTS;
  if (!insts.length) return [];
  return getRouterQuotes(insts, options);
}

export async function getHistory(
  symbol: string,
  timeframeInput?: string | null,
  limit = 260,
  options: MarketFetchOptions = {},
): Promise<MarketHistoryResult> {
  const inst = getInstrument(symbol);
  if (!inst) throw new Error(`Unknown symbol: ${symbol}`);
  const timeframe = normalizeTimeframe(timeframeInput) ?? "1D";
  return getRouterHistory(inst, timeframe, limit, options);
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
    const selection = resolveProviderSelection(inst);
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
