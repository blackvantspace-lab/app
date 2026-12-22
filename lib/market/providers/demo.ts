import { demoQuote, generateCandles } from "@/lib/demo";
import type { Candle, DataMode, Instrument, Quote, Timeframe } from "@/lib/types";

export const DEMO_PROVIDER = "Demo" as const;
export const DEMO_MODE: DataMode = "demo";

export function getDemoHistory(inst: Instrument, tf: Timeframe, limit: number): Candle[] {
  return generateCandles(inst, tf, Math.max(60, Math.min(limit, 500)));
}

export function getDemoQuote(inst: Instrument): Quote {
  return demoQuote(inst);
}
