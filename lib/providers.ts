import { buildAnalysis } from "./engine";
import { getInstrument, INSTRUMENTS } from "./instruments";
import { getHistory, getQuotes as getMarketQuotes } from "./market";
import type { Analysis, Candle, DataMode, Instrument, Market, MarketRow, Quote, Timeframe } from "./types";
import type { MarketFetchOptions } from "./market";
import { publicFeedLabel, whiteLabelAnalysis, whiteLabelQuote } from "./market/public";

/**
 * Market data orchestration for the public UI and signal engine.
 * Internal providers are selected server-side by the market router; public
 * responses are white-labelled with neutral BVS feed labels. Every quote,
 * history item and analysis carries an explicit dataMode
 * ("live" | "delayed" | "demo").
 */

export interface CandleResult {
  candles: Candle[];
  source: string;
  dataMode: DataMode;
  provider: string;
}

// Server-rendered pages use public/cached feeds only; keyed providers are reserved
// for the /api/market and /api/analyze routes so the free-tier credit budget is never
// exhausted by crawlers or concurrent page renders. Client components hydrate quotes
// from /api/market/quote.
const PAGE_OPTIONS: MarketFetchOptions = { allowForexStocks: false, allowStockFallback: false };

export async function getQuotes(market?: Market, options: MarketFetchOptions = PAGE_OPTIONS): Promise<Quote[]> {
  const symbols = INSTRUMENTS.filter((i) => !market || i.market === market).map((i) => i.symbol);
  const quotes = await getMarketQuotes(symbols, options);
  return quotes.filter((q): q is Quote => Boolean(q)).map(whiteLabelQuote);
}

export async function getCandles(inst: Instrument, tf: Timeframe = "1D", options: MarketFetchOptions = PAGE_OPTIONS): Promise<CandleResult> {
  const result = await getHistory(inst.symbol, tf, 260, options);
  const source = publicFeedLabel(result.dataMode);
  return {
    candles: result.candles,
    source,
    dataMode: result.dataMode,
    provider: source,
  };
}

export async function getAnalysis(symbol: string, tf: Timeframe = "1D", options: MarketFetchOptions = PAGE_OPTIONS): Promise<Analysis | null> {
  const inst = getInstrument(symbol);
  if (!inst) return null;
  const { candles, source, dataMode } = await getCandles(inst, tf, options);
  return whiteLabelAnalysis(buildAnalysis(inst, tf, candles, dataMode, source));
}

export async function getAllAnalyses(tf: Timeframe = "1D", options: MarketFetchOptions = PAGE_OPTIONS): Promise<Analysis[]> {
  const results = await Promise.all(INSTRUMENTS.map((inst) => getAnalysis(inst.symbol, tf, options)));
  return results.filter((a): a is Analysis => a !== null);
}

export async function getMarketRows(options: MarketFetchOptions = PAGE_OPTIONS): Promise<MarketRow[]> {
  const [quotes, analyses] = await Promise.all([getQuotes(undefined, options), getAllAnalyses("1D", options)]);
  const analysisMap = new Map(analyses.map((a) => [a.symbol, a]));
  return quotes
    .map((quote) => {
      const analysis = analysisMap.get(quote.symbol);
      if (!analysis) return null;
      // Use the live/delayed/demo candles already fetched for the 1D analysis so the sparkline matches the feed.
      const spark = analysis.candles.slice(-40).map((c) => c.close);
      return { quote, spark, brief: analysis.brief };
    })
    .filter((row): row is MarketRow => Boolean(row));
}
