import {
  atr as atrSeries,
  bollinger,
  clamp,
  ema,
  lastOf,
  macd as macdSeries,
  rsi as rsiSeries,
  sma,
  stochastic,
  type Series,
} from "./indicators";
import type {
  Analysis,
  Candle,
  IndicatorRow,
  IndicatorSnapshot,
  Instrument,
  Reason,
  SignalType,
  Timeframe,
  TradePlan,
} from "./types";

const CHART_BARS = 90;

export function signalFromScore(score: number): SignalType {
  if (score >= 45) return "STRONG_BUY";
  if (score >= 15) return "BUY";
  if (score <= -45) return "STRONG_SELL";
  if (score <= -15) return "SELL";
  return "NEUTRAL";
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

function biasOf(value: number, deadZone = 0.12): Reason["bias"] {
  if (value > deadZone) return "bullish";
  if (value < -deadZone) return "bearish";
  return "neutral";
}

interface Computed {
  snapshot: IndicatorSnapshot;
  prevMacdHist: number;
  prevClose: number;
  high20: number;
  low20: number;
  priorHigh: number;
  priorLow: number;
  volRatio: number;
  pctChange: number;
}

function computeSnapshot(candles: Candle[]): Computed {
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const volumes = candles.map((c) => c.volume);
  const n = candles.length;

  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, 50);
  const ema200 = ema(closes, Math.min(200, Math.max(50, n - 5)));
  const rsi = rsiSeries(closes, 14);
  const macd = macdSeries(closes, 12, 26, 9);
  const bb = bollinger(closes, 20, 2);
  const atr = atrSeries(candles, 14);
  const stoch = stochastic(candles, 14, 3);
  const volAvg = sma(volumes, 20);

  const last = candles[n - 1];
  const bbUpper = lastOf(bb.upper);
  const bbLower = lastOf(bb.lower);
  const bbMiddle = lastOf(bb.middle);
  const bbWidth = bbUpper - bbLower;

  const snapshot: IndicatorSnapshot = {
    rsi: lastOf(rsi),
    macd: lastOf(macd.macd),
    macdSignal: lastOf(macd.signal),
    macdHist: lastOf(macd.hist),
    ema20: lastOf(ema20),
    ema50: lastOf(ema50),
    ema200: lastOf(ema200),
    bbUpper,
    bbMiddle,
    bbLower,
    atr: Math.max(lastOf(atr), last.close * 0.0005),
    stochK: lastOf(stoch.k),
    stochD: lastOf(stoch.d),
    volumeAvg20: lastOf(volAvg) || last.volume,
    pctB: bbWidth > 0 ? (last.close - bbLower) / bbWidth : 0.5,
  };

  const high20 = Math.max(...highs.slice(-21));
  const low20 = Math.min(...lows.slice(-21));
  const priorHigh = Math.max(...highs.slice(-21, -1));
  const priorLow = Math.min(...lows.slice(-21, -1));
  const prevClose = candles[n - 2]?.close ?? last.open;

  return {
    snapshot,
    prevMacdHist: macd.hist[n - 2] ?? snapshot.macdHist,
    prevClose,
    high20,
    low20,
    priorHigh,
    priorLow,
    volRatio: snapshot.volumeAvg20 > 0 ? last.volume / snapshot.volumeAvg20 : 1,
    pctChange: prevClose > 0 ? ((last.close - prevClose) / prevClose) * 100 : 0,
  };
}

export interface EngineOutput {
  signal: SignalType;
  score: number;
  confidence: number;
  summary: string;
  indicators: IndicatorSnapshot;
  indicatorRows: IndicatorRow[];
  reasons: Reason[];
  levels: Analysis["levels"];
  plan: TradePlan;
  overlays: Analysis["overlays"];
  brief: Analysis["brief"];
}

/**
 * BlackVant Signal Engine.
 *
 * A transparent, rules-based composite model. Seven weighted factors
 * (trend, MACD, RSI, stochastic, Bollinger, volume, price structure) each
 * produce a score between -1 and +1, which are combined into a final
 * score from -100 to +100. Swap or extend the weights below to tune it,
 * or replace this module with an ML model behind /api/analyze.
 */
export function runEngine(candles: Candle[], decimals: number): EngineOutput {
  const n = candles.length;
  const last = candles[n - 1];
  const prev = candles[n - 2] ?? last;
  const s = computeSnapshot(candles);

  // ---------------- Factor scores (-1 .. +1) ----------------
  const trendScore =
    0.4 * (s.snapshot.ema20 >= s.snapshot.ema50 ? 1 : -1) +
    0.35 * (s.snapshot.ema50 >= s.snapshot.ema200 ? 1 : -1) +
    0.25 * (last.close >= s.snapshot.ema50 ? 1 : -1);

  let rsiScore = clamp((s.snapshot.rsi - 50) / 18, -1, 1);
  if (s.snapshot.rsi >= 78) rsiScore = Math.min(rsiScore, 0.25);
  if (s.snapshot.rsi <= 22) rsiScore = Math.max(rsiScore, -0.25);

  const histNorm = clamp(s.snapshot.macdHist / (s.snapshot.atr * 0.3), -1, 1);
  const macdScore = clamp(
    histNorm * 0.6 +
      (s.snapshot.macdHist >= 0 ? 0.3 : -0.3) +
      (s.snapshot.macdHist >= s.prevMacdHist ? 0.15 : -0.15),
    -1,
    1,
  );

  let stochScore =
    clamp((s.snapshot.stochK - 50) / 25, -1, 1) * 0.6 + (s.snapshot.stochK >= s.snapshot.stochD ? 0.4 : -0.4);
  if (s.snapshot.stochK >= 88) stochScore = Math.min(stochScore, 0.3);
  if (s.snapshot.stochK <= 12) stochScore = Math.max(stochScore, -0.3);

  const bbScore = clamp((s.snapshot.pctB - 0.5) * 2.2, -1, 1);

  const candleDir = Math.sign(last.close - last.open);
  const volScore = candleDir * clamp((s.volRatio - 0.9) / 0.9, 0, 1);

  let breakoutScore: number;
  if (last.close > s.priorHigh) breakoutScore = 1;
  else if (last.close < s.priorLow) breakoutScore = -1;
  else {
    const range = s.priorHigh - s.priorLow;
    breakoutScore = range > 0 ? clamp(((last.close - (s.priorHigh + s.priorLow) / 2) / (range / 2)) * 0.5, -0.5, 0.5) : 0;
  }

  const factors = [
    { key: "trend", weight: 0.27, score: clamp(trendScore, -1, 1) },
    { key: "macd", weight: 0.2, score: macdScore },
    { key: "rsi", weight: 0.16, score: rsiScore },
    { key: "stoch", weight: 0.11, score: stochScore },
    { key: "bb", weight: 0.08, score: bbScore },
    { key: "volume", weight: 0.06, score: volScore },
    { key: "structure", weight: 0.12, score: breakoutScore },
  ];

  const rawScore = factors.reduce((acc, f) => acc + f.weight * f.score, 0) * 100;
  const score = Math.round(clamp(rawScore, -100, 100));
  const signal = signalFromScore(score);
  const dir = Math.sign(score);

  let agreement = 0;
  for (const f of factors) {
    if (dir === 0) {
      if (Math.abs(f.score) < 0.2) agreement += f.weight;
    } else if (f.score * dir > 0) {
      agreement += f.weight * Math.abs(f.score);
    }
  }
  const conviction = Math.abs(score) / 100;
  const confidence =
    dir === 0
      ? Math.round(clamp(50 + agreement * 22, 50, 78))
      : Math.round(clamp(46 + conviction * 34 + agreement * 28, 50, 96));

  // ---------------- Levels ----------------
  const price = last.close;
  const atrV = s.snapshot.atr;
  const pivot = (last.high + last.low + last.close) / 3;
  const levels = {
    support: Math.min(s.low20, price - atrV * 0.5),
    resistance: Math.max(s.high20, price + atrV * 0.5),
    pivot,
    high20: s.high20,
    low20: s.low20,
  };

  const direction: "long" | "short" =
    score > 0 ? "long" : score < 0 ? "short" : s.snapshot.ema20 >= s.snapshot.ema50 ? "long" : "short";
  const sign = direction === "long" ? 1 : -1;
  const round = (v: number) => roundTo(v, decimals);
  const minRisk = price * 0.002;
  const risk = Math.max(atrV * 1.5, minRisk);
  const plan: TradePlan = {
    direction,
    entry: round(price),
    stopLoss: round(price - sign * risk),
    takeProfit1: round(price + sign * risk * 1.33),
    takeProfit2: round(price + sign * risk * 2.33),
    riskReward1: 1.33,
    riskReward2: 2.33,
  };

  // ---------------- Human-readable reasoning ----------------
  const f = (v: number) => v.toFixed(decimals);
  const emaOrder =
    s.snapshot.ema20 > s.snapshot.ema50 && s.snapshot.ema50 > s.snapshot.ema200
      ? "a bullish stack (EMA20 > EMA50 > EMA200)"
      : s.snapshot.ema20 < s.snapshot.ema50 && s.snapshot.ema50 < s.snapshot.ema200
        ? "a bearish stack (EMA20 < EMA50 < EMA200)"
        : "a mixed stack with no clear long-term alignment";
  const trendBias = biasOf(trendScore);
  const trendDetail = `EMA20 ${f(s.snapshot.ema20)}, EMA50 ${f(s.snapshot.ema50)}, EMA200 ${f(s.snapshot.ema200)} — ${emaOrder}. Price trades ${(
    ((last.close - s.snapshot.ema50) / s.snapshot.ema50) *
    100
  ).toFixed(2)}% ${last.close >= s.snapshot.ema50 ? "above" : "below"} the EMA50.`;

  // Wording thresholds mirror biasOf(rsiScore, 0.05): >50.9 is bullish, <49.1 is bearish.
  let rsiDetail: string;
  if (s.snapshot.rsi >= 70) rsiDetail = "overbought territory — momentum is strong but chasing carries pullback risk";
  else if (s.snapshot.rsi >= 57) rsiDetail = "momentum favours buyers without being stretched";
  else if (s.snapshot.rsi > 51) rsiDetail = "momentum leans mildly to the upside, though the edge is small";
  else if (s.snapshot.rsi >= 49) rsiDetail = "momentum is balanced with no clear edge";
  else if (s.snapshot.rsi > 30) rsiDetail = "momentum favours sellers";
  else rsiDetail = "oversold territory — selling pressure is extended and a bounce is possible";
  const rsiDetailFull = `RSI(14) reads ${s.snapshot.rsi.toFixed(1)} — ${rsiDetail}.`;

  // A histogram expands when it moves further from zero: up for positive, down for negative.
  const histExpanding =
    s.snapshot.macdHist >= 0 ? s.snapshot.macdHist >= s.prevMacdHist : s.snapshot.macdHist <= s.prevMacdHist;
  const macdDetail = `MACD ${f(s.snapshot.macd)} is ${s.snapshot.macd >= s.snapshot.macdSignal ? "above" : "below"} its signal line ${f(
    s.snapshot.macdSignal,
  )} with a ${s.snapshot.macdHist >= 0 ? "positive" : "negative"} histogram that is ${
    histExpanding ? "expanding" : "contracting"
  }.`;

  const stochDetail = `Stochastic %K ${s.snapshot.stochK.toFixed(1)} vs %D ${s.snapshot.stochD.toFixed(1)} — ${
    s.snapshot.stochK >= s.snapshot.stochD ? "the fast line is on top" : "the fast line is below"
  }${s.snapshot.stochK >= 80 ? " in overbought territory" : s.snapshot.stochK <= 20 ? " in oversold territory" : ""}.`;

  const bbDetail = `Price sits at ${(s.snapshot.pctB * 100).toFixed(0)}% of the Bollinger Band (upper ${f(
    s.snapshot.bbUpper,
  )}, lower ${f(s.snapshot.bbLower)}), ${s.snapshot.pctB > 0.8 ? "testing the upper band" : s.snapshot.pctB < 0.2 ? "testing the lower band" : "inside the normal range"}.`;

  const volDetail = `Latest volume is ${s.volRatio.toFixed(2)}x the 20-period average, ${
    s.volRatio >= 1.1 && candleDir !== 0 ? "confirming" : "not strongly confirming"
  } the latest ${candleDir >= 0 ? "up" : "down"} candle.`;

  const structureDetail = `Price closed ${((last.close / s.priorHigh) * 100 - 100).toFixed(2)}% relative to the prior 20-bar high and sits ${
    last.close > s.priorHigh
      ? "above the recent range — a breakout"
      : last.close < s.priorLow
        ? "below the recent range — a breakdown"
        : "inside the recent 20-bar range"
  }.`;

  const reasons: Reason[] = [
    { label: "Trend", detail: trendDetail, bias: trendBias },
    { label: "RSI momentum", detail: rsiDetailFull, bias: biasOf(rsiScore, 0.05) },
    { label: "MACD", detail: macdDetail, bias: biasOf(macdScore) },
    { label: "Stochastic", detail: stochDetail, bias: biasOf(stochScore) },
    { label: "Volatility bands", detail: bbDetail, bias: biasOf(bbScore, 0.2) },
    { label: "Volume", detail: volDetail, bias: biasOf(volScore, 0.2) },
    { label: "Price structure", detail: structureDetail, bias: biasOf(breakoutScore, 0.15) },
  ];

  const indicatorRows: IndicatorRow[] = [
    { name: "RSI (14)", value: s.snapshot.rsi.toFixed(1), bias: biasOf(rsiScore, 0.05) },
    {
      name: "MACD (12, 26, 9)",
      value: f(s.snapshot.macd),
      bias: biasOf(snapshotMacdScore(s)),
    },
    { name: "MACD histogram", value: f(s.snapshot.macdHist), bias: s.snapshot.macdHist >= 0 ? "bullish" : "bearish" },
    { name: "EMA 20", value: f(s.snapshot.ema20), bias: last.close >= s.snapshot.ema20 ? "bullish" : "bearish" },
    { name: "EMA 50", value: f(s.snapshot.ema50), bias: last.close >= s.snapshot.ema50 ? "bullish" : "bearish" },
    { name: "EMA 200", value: f(s.snapshot.ema200), bias: last.close >= s.snapshot.ema200 ? "bullish" : "bearish" },
    { name: "Stochastic %K / %D", value: `${s.snapshot.stochK.toFixed(1)} / ${s.snapshot.stochD.toFixed(1)}`, bias: biasOf(stochScore, 0.05) },
    { name: "Bollinger %B", value: `${(s.snapshot.pctB * 100).toFixed(1)}%`, bias: biasOf(bbScore, 0.2) },
    { name: "ATR (14)", value: f(s.snapshot.atr), bias: "neutral" },
    { name: "Volume vs avg", value: `${s.volRatio.toFixed(2)}x`, bias: biasOf(volScore, 0.2) },
    { name: "20-bar structure", value: structureDetail.split(" — ")[1]?.replace(".", "") ?? "in range", bias: biasOf(breakoutScore, 0.15) },
  ];

  const labelMap: Record<SignalType, string> = {
    STRONG_BUY: "a Strong Buy",
    BUY: "a Buy",
    NEUTRAL: "Neutral",
    SELL: "a Sell",
    STRONG_SELL: "a Strong Sell",
  };
  const toneSentence =
    signal === "NEUTRAL"
      ? "The factors are mixed, so the engine sees no high-conviction edge at current prices."
      : `The bullish and bearish factors lean ${signal.includes("BUY") ? "to the upside" : "to the downside"} with ${agreement * 100 >= 55 ? "broad" : "only partial"} agreement across the seven factors.`;

  const summary = `Price is ${f(price)} on the session (${s.pctChange >= 0 ? "+" : ""}${s.pctChange.toFixed(2)}%). BlackVant's engine rates it ${
    labelMap[signal]
  } with a composite score of ${score > 0 ? "+" : ""}${score}/100 and ${confidence}% confidence. ${toneSentence} ${
    trendScore >= 0 ? "Trend structure is supportive" : "Trend structure is a headwind"
  }, and RSI at ${s.snapshot.rsi.toFixed(1)} shows ${s.snapshot.rsi >= 70 ? "overbought" : s.snapshot.rsi <= 30 ? "oversold" : "balanced"} momentum.`;

  const overlays = {
    ema20: sliceSeries(ema(candles.map((c) => c.close), 20), CHART_BARS),
    ema50: sliceSeries(ema(candles.map((c) => c.close), 50), CHART_BARS),
  };

  void prev;

  return {
    signal,
    score,
    confidence,
    summary,
    indicators: s.snapshot,
    indicatorRows,
    reasons,
    levels,
    plan,
    overlays,
    brief: { signal, score, confidence, rsi: s.snapshot.rsi },
  };
}

function snapshotMacdScore(s: Computed): number {
  const histNorm = clamp(s.snapshot.macdHist / (s.snapshot.atr * 0.3), -1, 1);
  return clamp(
    histNorm * 0.6 + (s.snapshot.macdHist >= 0 ? 0.3 : -0.3) + (s.snapshot.macdHist >= s.prevMacdHist ? 0.15 : -0.15),
    -1,
    1,
  );
}

function sliceSeries(series: Series, count: number): number[] {
  const out: number[] = [];
  let last = 0;
  for (const v of series) if (v !== null && Number.isFinite(v)) last = v;
  const start = Math.max(0, series.length - count);
  for (let i = start; i < series.length; i++) {
    const v = series[i];
    if (v !== null && Number.isFinite(v)) last = v;
    out.push(last);
  }
  return out;
}

export function buildAnalysis(
  instrument: Instrument,
  timeframe: Timeframe,
  candles: Candle[],
  dataMode: import("./types").DataMode,
  provider: string,
): Analysis {
  const engine = runEngine(candles, instrument.decimals);
  const chartCandles = candles.slice(-CHART_BARS);
  const n = candles.length;
  const last = candles[n - 1];
  const prevClose = candles[n - 2]?.close ?? last.open;
  const changePct = prevClose > 0 ? ((last.close - prevClose) / prevClose) * 100 : 0;

  return {
    symbol: instrument.symbol,
    name: instrument.name,
    market: instrument.market,
    timeframe,
    price: roundTo(last.close, instrument.decimals),
    changePct: Number(changePct.toFixed(2)),
    decimals: instrument.decimals,
    prefix: instrument.prefix,
    source: provider,
    dataMode,
    provider,
    generatedAt: Date.now(),
    signal: engine.signal,
    score: engine.score,
    confidence: engine.confidence,
    summary: engine.summary,
    indicators: engine.indicators,
    indicatorRows: engine.indicatorRows,
    reasons: engine.reasons,
    levels: {
      support: roundTo(engine.levels.support, instrument.decimals),
      resistance: roundTo(engine.levels.resistance, instrument.decimals),
      pivot: roundTo(engine.levels.pivot, instrument.decimals),
      high20: roundTo(engine.levels.high20, instrument.decimals),
      low20: roundTo(engine.levels.low20, instrument.decimals),
    },
    plan: engine.plan,
    candles: chartCandles,
    overlays: engine.overlays,
    brief: engine.brief,
  };
}
