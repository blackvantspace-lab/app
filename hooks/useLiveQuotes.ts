"use client";

import { useEffect, useState } from "react";
import { INSTRUMENTS } from "@/lib/instruments";
import type { Quote } from "@/lib/types";

const VOL_BY_SYMBOL: Record<string, number> = Object.fromEntries(INSTRUMENTS.map((i) => [i.symbol, i.volatility]));

export type TickDir = 1 | -1 | 0;

interface LiveState {
  quotes: Quote[];
  dirs: Record<string, TickDir>;
  lastUpdate: number;
}

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

/**
 * Takes the server-rendered quotes and nudges them with small random ticks
 * (a few times per minute) so prices stream on the client. Prices are
 * cosmetic: they follow the underlying data mode (demo or live snapshot)
 * from the moment the page was rendered.
 */
export function useLiveQuotes(initial: Quote[], intervalMs = 2500) {
  const [state, setState] = useState<LiveState>({ quotes: initial, dirs: {}, lastUpdate: 0 });

  useEffect(() => {
    setState({ quotes: initial, dirs: {}, lastUpdate: 0 });
  }, [initial]);

  useEffect(() => {
    const id = setInterval(() => {
      setState((prev) => {
        const dirs: Record<string, TickDir> = {};
        const quotes = prev.quotes.map((q) => {
          const vol = VOL_BY_SYMBOL[q.symbol] ?? 0.01;
          const step = (Math.random() - 0.5) * vol * 0.09;
          const price = roundTo(q.price * (1 + step), q.decimals);
          if (price === q.price) {
            dirs[q.symbol] = 0;
            return q;
          }
          const change = roundTo(price - q.prevClose, q.decimals);
          dirs[q.symbol] = price > q.price ? 1 : -1;
          return {
            ...q,
            price,
            change,
            changePct: Number(((change / q.prevClose) * 100).toFixed(2)),
            dayHigh: Math.max(q.dayHigh, price),
            dayLow: Math.min(q.dayLow, price),
          };
        });
        return { quotes, dirs, lastUpdate: Date.now() };
      });
    }, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return state;
}
