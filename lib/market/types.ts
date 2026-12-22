import type { Candle, DataMode, Market, Quote, Timeframe } from "@/lib/types";

export type { Candle, DataMode, Quote, Timeframe };

export interface SymbolInfo {
  symbol: string;
  name: string;
  market: Market;
  decimals: number;
  prefix: string;
  provider: string;
  dataMode: DataMode;
}

export interface ProviderSelection {
  provider: "Binance" | "TwelveData" | "Finnhub" | "Demo";
  mode: DataMode;
}

export interface MarketHistoryResult {
  symbol: string;
  timeframe: string;
  candles: Candle[];
  dataMode: DataMode;
  source: string;
  provider: string;
  updatedAt: number;
}

export interface MarketQuoteResult {
  symbol: string;
  quote: Quote;
  dataMode: DataMode;
  source: string;
  provider: string;
  updatedAt: number;
}

export interface MarketFetchOptions {
  allowForexStocks?: boolean;
  allowStockFallback?: boolean;
  allowCrypto?: boolean;
}
