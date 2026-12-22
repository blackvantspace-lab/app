import { buildAnalysis } from "./engine";
import { getInstrument, INSTRUMENTS } from "./instruments";
import { getHistory, getQuotes as getMarketQuotes } from "./market";
import type { Analysis, Candle, DataMode, Instrument, Market, MarketRow, Quote, Timeframe } from "./types";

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

export async function getQuotes(market?: Market): Promise<Quote[]> {
  const symbols = INSTRUMENTS.filter((i) => !market || i.market === market).map((i) => i.symbol);
  const quotes = await getMarketQuotes(symbols);
  return quotes.filter((q): q is Quote => Boolean(q));
}

export async function getCandles(inst: Instrument, tf: Timeframe = "1D"): Promise<CandleResult> {
  const result = await getHistory(inst.symbol, tf, 260);
  return {
    candles: result.candles,
    source: result.source,
    dataMode: result.dataMode,
    provider: result.provider,
  };
}

export async function getAnalysis(symbol: string, tf: Timeframe = "1D"): Promise<Analysis | null> {
  const inst = getInstrument(symbol);
  if (!inst) return null;
  const { candles, source, dataMode } = await getCandles(inst, tf);
  return buildAnalysis(inst, tf, candles, dataMode, source);
}

export async function getAllAnalyses(tf: Timeframe = "1D"): Promise<Analysis[]> {
  const results = await Promise.all(INSTRUMENTS.map((inst) => getAnalysis(inst.symbol, tf)));
  return results.filter((a): a is Analysis => a !== null);
}

export async function getMarketRows(): Promise<MarketRow[]> {
  const [quotes, analyses] = await Promise.all([getQuotes(), getAllAnalyses("1D")]);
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
