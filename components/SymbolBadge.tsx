"use client";

import { cn } from "@/lib/format";
import { mapSymbolToShort } from "@/lib/market/symbols";
import type { Market } from "@/lib/types";

/**
 * Compact per-instrument badge used across the watchlist surfaces.
 *  - Forex:  blue/cyan badge with the short code (EUR, GBP, JPY, EJ, XAU…)
 *  - Crypto: amber/gold badge with the ticker (BTC, ETH, DOGE, SUI…)
 *  - Stocks: slate badge with the first two letters (AA, NV, TS…)
 * Label resolution reuses lib/market/symbols so badges, heatmap tiles and
 * URL short codes can never drift apart.
 */

/** Badge label: FX/crypto short code; stocks keep their first two letters. */
export function symbolBadgeLabel(symbol: string, market: Market): string {
  if (market === "stocks") return symbol.slice(0, 2);
  return mapSymbolToShort(symbol);
}

const BADGE_STYLES: Record<Market, string> = {
  forex: "border-sky-400/40 bg-sky-500/15 text-sky-300",
  crypto: "border-gold/40 bg-gold/15 text-gold",
  stocks: "border-slate-400/30 bg-slate-500/15 text-slate-300",
};

const BADGE_SIZES = {
  /** 20px — heatmap tiles */
  sm: "h-5 w-5 text-[7px]",
  /** 24px — compact list rows */
  md: "h-6 w-6 text-[8px]",
  /** 28px — emphasis list rows */
  lg: "h-7 w-7 text-[9px]",
} as const;

export type SymbolBadgeSize = keyof typeof BADGE_SIZES;

export function SymbolBadge({
  symbol,
  market,
  size = "md",
  className,
}: {
  symbol: string;
  market: Market;
  size?: SymbolBadgeSize;
  className?: string;
}) {
  const label = symbolBadgeLabel(symbol, market);
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-md border font-display font-bold uppercase leading-none tracking-tight",
        BADGE_STYLES[market],
        BADGE_SIZES[size],
        className,
      )}
      title={symbol}
      aria-hidden="true"
    >
      {label}
    </span>
  );
}

/**
 * Tiny legend row: "● Positive ● Negative" — blue-positive / red-negative.
 * Stays on one line in the 320px panel and the 360px mobile drawer.
 */
export function ChangeLegend({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[0.12em]", className)} aria-label="Colour legend: positive is blue, negative is red">
      <span className="inline-flex items-center gap-1 text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true" />
        Positive
      </span>
      <span className="inline-flex items-center gap-1 text-muted">
        <span className="h-1.5 w-1.5 rounded-full bg-bear" aria-hidden="true" />
        Negative
      </span>
    </div>
  );
}