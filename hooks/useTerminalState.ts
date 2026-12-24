"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Timeframe } from "@/lib/types";
import { normalizeTimeframeParam, resolveSymbolParam } from "@/lib/market/symbols";

/** Terminal defaults: full symbol only, daily candles (the deepest supported timeframe). */
export const DEFAULT_TERMINAL_SYMBOL = "BTCUSD";
export const DEFAULT_TERMINAL_TIMEFRAME: Timeframe = "1D";

export interface TerminalState {
  /** Canonical full symbol (BTCUSD, USDJPY, AAPL…). Never a short code. */
  symbol: string;
  /** One of the supported timeframes: 1H, 4H, 1D. */
  timeframe: Timeframe;
  /** Update the active symbol; short codes are normalised to full symbols. */
  setSymbol: (symbol: string) => void;
  /** Update the active timeframe (1H | 4H | 1D). */
  setTimeframe: (timeframe: Timeframe) => void;
}

/**
 * Single source of truth for the active terminal symbol and timeframe.
 *
 * State lives in the URL (?symbol=BTCUSD&tf=1D) so the topbar, ticker strip,
 * heatmap, chart and AI panel all read the same values, deep links and browser
 * back/forward work, and no panel can drift out of sync. Short codes coming
 * from URLs or heatmaps (JPY, BTC…) are normalised to full symbols via
 * lib/market/symbols; anything unsupported falls back to the defaults.
 */
export function useTerminalState(): TerminalState {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const symbol = resolveSymbolParam(searchParams.get("symbol")) ?? DEFAULT_TERMINAL_SYMBOL;
  const timeframe = normalizeTimeframeParam(searchParams.get("tf")) ?? DEFAULT_TERMINAL_TIMEFRAME;

  const updateParams = useCallback(
    (updates: { symbol?: string; tf?: Timeframe }) => {
      const params = new URLSearchParams(searchParams.toString());
      if (updates.symbol) {
        const full = resolveSymbolParam(updates.symbol);
        if (full) params.set("symbol", full);
      }
      if (updates.tf) params.set("tf", updates.tf);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  const setSymbol = useCallback((next: string) => updateParams({ symbol: next }), [updateParams]);
  const setTimeframe = useCallback((tf: Timeframe) => updateParams({ tf }), [updateParams]);

  return { symbol, timeframe, setSymbol, setTimeframe };
}