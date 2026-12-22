import { buildAnalysis } from "./engine";
import { getInstrument, INSTRUMENTS } from "./instruments";
import { getHistory, getQuotes as getMarketQuotes } from "./market";
import type { Analysis, Candle, DataMode, Instrument, Market, MarketRow, Quote, Timeframe } from "./types";
import type { MarketFetchOptions } from "./market";

/**
 * Market data orchestration for the public UI and signal engine.
 * Crypto (supported majors) uses Binance live; forex/stocks use TwelveData
 * (or Finnhub for US stocks) when server-side env keys exist; otherwise the
 * provider layer falls back to demo data. Every quote/history item carries an
 * explicit dataMode ("live" | "delayed" | "demo") and provider source.
 */

export interface CandleResult {
  candles: Candle[];
  source: string;
  dataMode: DataMode;
  provider: string;
}

// Server-rendered pages use public/cached feeds only; keyed providers (Twelve Data/Finnhub)
// are reserved for the /api/market and /api/analyze routes so the free-tier credit budget
// is never exhausted by crawlers or concurrent page renders. Client components hydrate quotes
// from /api/market/quote.
const PAGE_OPTIONS: MarketFetchOptions = { allowTwelveData: false, allowFinnhub: false };

export async function getQuotes(market?: Market, options: MarketFetchOptions = PAGE_OPTIONS): Promise<Quote[]> {
  const symbols = INSTRUMENTS.filter((i) => !market || i.market === market).map((i) => i.symbol);
  const quotes = await getMarketQuotes(symbols, options);
  return quotes.filter((q): q is Quote => Boolean(q));
}

export async function getCandles(inst: Instrument, tf: Timeframe = "1D", options: MarketFetchOptions = PAGE_OPTIONS): Promise<CandleResult> {
  const result = await getHistory(inst.symbol, tf, 260, options);
  return {
    candles: result.candles,
    source: result.source,
    dataMode: result.dataMode,
    provider: result.provider,
  };
}

export async function getAnalysis(symbol: string, tf: Timeframe = "1D", options: MarketFetchOptions = PAGE_OPTIONS): Promise<Analysis | null> {
  const inst = getInstrument(symbol);
  if (!inst) return null;
  const { candles, source, dataMode } = await getCandles(inst, tf, options);
  return buildAnalysis(inst, tf, candles, dataMode, source);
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
