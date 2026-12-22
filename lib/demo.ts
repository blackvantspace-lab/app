import { getInstrument, INSTRUMENTS } from "./instruments";
import type { Candle, Instrument, Market, Quote, Timeframe } from "./types";

/**
 * Deterministic demo market data.
 *
 * Every symbol gets a seeded geometric random walk with cyclical trends,
 * volatility clustering and wicks, so charts and signals look realistic
 * and stay identical between server and client renders. Live providers
 * (see lib/providers.ts) replace this data when DATA_MODE=live.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface TfConfig {
  step: number;
  bars: number;
  volScale: number;
  driftScale: number;
}

const TF: Record<Timeframe, TfConfig> = {
  "1H": { step: HOUR, bars: 220, volScale: 0.16, driftScale: 0.09 },
  "4H": { step: 4 * HOUR, bars: 220, volScale: 0.42, driftScale: 0.3 },
  "1D": { step: DAY, bars: 260, volScale: 1, driftScale: 1 },
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

export function generateCandles(instrument: Instrument, timeframe: Timeframe = "1D", bars?: number): Candle[] {
  const cfg = TF[timeframe];
  const count = bars ?? cfg.bars;
  const rng = mulberry32(hashString(`${instrument.symbol}:${timeframe}`));
  const phase = rng() * Math.PI * 2;
  // Dampen the raw volatility so 260-bar paths stay realistic instead of wandering wildly.
  const vol = instrument.volatility * cfg.volScale * 0.62;
  const drift = instrument.trend * cfg.driftScale;

  // Align the last closed candle to a clean boundary so output is stable.
  const now = Date.now();
  const lastTime = Math.floor(now / cfg.step) * cfg.step - cfg.step;
  const times: number[] = [];
  for (let i = count - 1; i >= 0; i--) times.push(lastTime - i * cfg.step);

  // Generate a normalised OHLC path starting around 100.
  const raw: Candle[] = [];
  let prevClose = 100;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    // A long swing plus a shorter pullback cycle gives trends and corrections.
    const swing = Math.sin(t * Math.PI * 2.4 + phase) * vol * 0.32;
    const pullback = Math.sin(t * Math.PI * 9 + phase * 1.7) * vol * 0.14;
    const shock = i === Math.floor(count * 0.58) ? -vol * 1.3 : i === Math.floor(count * 0.81) ? vol : 0;
    const regimeVol = vol * (0.75 + 0.55 * Math.abs(Math.sin(i * 0.11 + phase)));
    const ret = drift + swing + pullback + shock + gaussian(rng) * regimeVol;

    const open = prevClose * (1 + gaussian(rng) * vol * 0.08);
    const close = open * (1 + ret);
    const high = Math.max(open, close) * (1 + Math.abs(gaussian(rng)) * vol * 0.55);
    const low = Math.min(open, close) * (1 - Math.abs(gaussian(rng)) * vol * 0.55);
    const volume = ((instrument.liquidity * cfg.step) / DAY) * (0.55 + rng() * 0.7 + Math.abs(ret) * 12);
    raw.push({ time: times[i], open, high, low, close, volume });
    prevClose = close;
  }

  // Rescale so the latest candle closes at the instrument's base price.
  const scale = instrument.base / raw[raw.length - 1].close;
  return raw.map((c) => ({
    time: c.time,
    open: c.open * scale,
    high: c.high * scale,
    low: c.low * scale,
    close: c.close * scale,
    volume: c.volume,
  }));
}

export function demoQuote(instrument: Instrument): Quote {
  const candles = generateCandles(instrument, "1D");
  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2];
  const price = roundTo(last.close, instrument.decimals);
  const prevClose = roundTo(prev.close, instrument.decimals);
  const change = price - prevClose;
  return {
    symbol: instrument.symbol,
    name: instrument.name,
    market: instrument.market,
    price,
    prevClose,
    change: roundTo(change, instrument.decimals),
    changePct: Number(((change / prevClose) * 100).toFixed(2)),
    dayHigh: roundTo(last.high, instrument.decimals),
    dayLow: roundTo(last.low, instrument.decimals),
    volume: Math.round(last.volume),
    decimals: instrument.decimals,
    prefix: instrument.prefix,
    source: "Demo",
    dataMode: "demo",
    provider: "Demo",
    updatedAt: Date.now(),
  };
}

export function demoQuotes(market?: Market): Quote[] {
  return INSTRUMENTS.filter((i) => !market || i.market === market).map(demoQuote);
}

export function getInstrumentOrThrow(symbol: string): Instrument {
  const inst = getInstrument(symbol);
  if (!inst) throw new Error(`Unknown symbol: ${symbol}`);
  return inst;
}
