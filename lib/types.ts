export type Market = "forex" | "crypto" | "stocks";

export type DataMode = "live" | "delayed" | "demo";

export type Timeframe = "1H" | "4H" | "1D";

export interface Instrument {
  symbol: string;
  name: string;
  market: Market;
  /** Latest demo price (the series is rescaled so the last close matches this). */
  base: number;
  decimals: number;
  /** Typical per-day volatility as a fraction (0.02 = 2%). */
  volatility: number;
  /** Demo drift per day (positive = uptrend, negative = downtrend). */
  trend: number;
  /** Approximate 24h notional volume in USD. */
  liquidity: number;
  prefix: string;
  aliases: string[];
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Quote {
  symbol: string;
  name: string;
  market: Market;
  price: number;
  prevClose: number;
  change: number;
  changePct: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  decimals: number;
  prefix: string;
  source: string;
  dataMode: DataMode;
  provider: string;
  updatedAt?: number;
}

export type SignalType = "STRONG_BUY" | "BUY" | "NEUTRAL" | "SELL" | "STRONG_SELL";

export interface Reason {
  label: string;
  detail: string;
  bias: "bullish" | "bearish" | "neutral";
}

export interface IndicatorRow {
  name: string;
  value: string;
  bias: "bullish" | "bearish" | "neutral";
}

export interface IndicatorSnapshot {
  rsi: number;
  macd: number;
  macdSignal: number;
  macdHist: number;
  ema20: number;
  ema50: number;
  ema200: number;
  bbUpper: number;
  bbMiddle: number;
  bbLower: number;
  atr: number;
  stochK: number;
  stochD: number;
  volumeAvg20: number;
  pctB: number;
}

export interface TradePlan {
  direction: "long" | "short";
  entry: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  riskReward1: number;
  riskReward2: number;
}

export interface Levels {
  support: number;
  resistance: number;
  pivot: number;
  high20: number;
  low20: number;
}

export interface Analysis {
  symbol: string;
  name: string;
  market: Market;
  timeframe: Timeframe;
  price: number;
  changePct: number;
  decimals: number;
  prefix: string;
  source: string;
  dataMode: DataMode;
  provider: string;
  generatedAt: number;
  signal: SignalType;
  score: number;
  confidence: number;
  summary: string;
  indicators: IndicatorSnapshot;
  indicatorRows: IndicatorRow[];
  reasons: Reason[];
  levels: Levels;
  plan: TradePlan;
  candles: Candle[];
  overlays: {
    ema20: number[];
    ema50: number[];
  };
  /** Compact form used in tables and watchlists. */
  brief: {
    signal: SignalType;
    score: number;
    confidence: number;
    rsi: number;
  };
}

export interface MarketRow {
  quote: Quote;
  spark: number[];
  brief: Analysis["brief"];
}

/**
 * PAYG-gated engine output. When a member has no active unlock entitlement,
 * /api/member/analyze returns this preview subset instead of a full Analysis:
 * price + chart data (free retention hook) with every engine signal removed.
 */
export interface AnalysisPreview {
  symbol: string;
  name: string;
  market: Market;
  timeframe: Timeframe;
  price: number;
  changePct: number;
  decimals: number;
  prefix: string;
  source: string;
  dataMode: DataMode;
  provider: string;
  generatedAt: number;
  candles: Candle[];
  overlays: { ema20: number[]; ema50: number[] };
  locked: true;
  /** BVcredit cost of one unlock (feature_pricing.terminal_unlock). */
  unlockCost?: number;
  unlockFeature?: string;
  /** True when the visitor is not signed in. */
  authRequired?: boolean;
  signedIn?: boolean;
  /** Current BVsmart Analysis Wallet balance (signed-in members). */
  balance?: number;
}

export type AnalysisResponse = Analysis | AnalysisPreview;

export function isAnalysisPreview(value: AnalysisResponse): value is AnalysisPreview {
  return (value as AnalysisPreview).locked === true;
}

export interface CommunityPost {
  id: string;
  author: string;
  role: string;
  symbol: string | null;
  sentiment: "bullish" | "bearish" | "neutral";
  body: string;
  createdAt: number;
  likes: number;
  liked?: boolean;
}
