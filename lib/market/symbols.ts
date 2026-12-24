import { getInstrument, INSTRUMENTS, TIMEFRAMES } from "@/lib/instruments";
import type { Timeframe } from "@/lib/types";

/**
 * Canonical symbol mapping for the terminal.
 *
 * Heatmap tiles, ticker strips and shared URLs may use short display codes
 * (EUR, JPY, BTC, AAPL…). Every market API (/api/market/quote,
 * /api/market/history, /api/analyze) only understands the full instrument
 * symbols defined in lib/instruments (EURUSD, USDJPY, BTCUSD, AAPL…).
 * These helpers keep the two vocabularies in sync in both directions.
 */

/** Short display codes -> full API symbols. Stocks are not listed: their ticker is already the full symbol. */
export const SHORT_TO_SYMBOL: Readonly<Record<string, string>> = {
  // Forex majors, crosses and gold
  EUR: "EURUSD",
  GBP: "GBPUSD",
  JPY: "USDJPY",
  AUD: "AUDUSD",
  CAD: "USDCAD",
  CHF: "USDCHF",
  NZD: "NZDUSD",
  EJ: "EURJPY",
  GJ: "GBPJPY",
  EG: "EURGBP",
  XAU: "XAUUSD",
  // Crypto
  BTC: "BTCUSD",
  ETH: "ETHUSD",
  SOL: "SOLUSD",
  BNB: "BNBUSD",
  XRP: "XRPUSD",
  ADA: "ADAUSD",
  DOGE: "DOGEUSD",
  AVAX: "AVAXUSD",
  LINK: "LINKUSD",
  DOT: "DOTUSD",
  TRX: "TRXUSD",
  LTC: "LTCUSD",
  BCH: "BCHUSD",
  UNI: "UNIUSD",
  ATOM: "ATOMUSD",
  NEAR: "NEARUSD",
  APT: "APTUSD",
  ARB: "ARBUSD",
  OP: "OPUSD",
  SUI: "SUIUSD",
};

/** Inverse of SHORT_TO_SYMBOL, derived once so both directions can never drift apart. */
const SYMBOL_TO_SHORT: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(SHORT_TO_SYMBOL).map(([short, symbol]) => [symbol, short]),
);

/**
 * Map a short code to the full symbol used by every market route.
 * EUR -> EURUSD, JPY -> USDJPY, BTC -> BTCUSD, XAU -> XAUUSD, …
 * Unknown codes (stock tickers such as AAPL, MSFT, NVDA) pass through unchanged.
 */
export function mapShortToSymbol(short: string): string {
  const key = short.trim().toUpperCase();
  return SHORT_TO_SYMBOL[key] ?? key;
}

/**
 * Inverse of mapShortToSymbol for display: full symbol -> short code.
 * EURUSD -> EUR, USDJPY -> JPY, BTCUSD -> BTC. Stock tickers stay as-is.
 */
export function mapSymbolToShort(symbol: string): string {
  const full = symbol.trim().toUpperCase();
  return SYMBOL_TO_SHORT[full] ?? full;
}

/**
 * Resolve a user-supplied symbol (URL param, heatmap tile, deep link) to a
 * canonical full symbol. Accepts short codes and full symbols; returns null
 * when the value does not match any known instrument.
 */
export function resolveSymbolParam(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const full = mapShortToSymbol(raw);
  return getInstrument(full) ? full : null;
}

/**
 * Validate a timeframe param against the set actually supported by
 * /api/market/history and /api/analyze (1H, 4H, 1D). Case-insensitive.
 */
export function normalizeTimeframeParam(raw: string | null | undefined): Timeframe | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  return (TIMEFRAMES as readonly string[]).includes(upper) ? (upper as Timeframe) : null;
}

/** Every canonical symbol served by /api/market/quote and /api/market/history. */
export const CANONICAL_SYMBOLS: readonly string[] = INSTRUMENTS.map((i) => i.symbol);