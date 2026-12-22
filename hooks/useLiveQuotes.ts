"use client";

import { useEffect, useMemo, useState } from "react";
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

// Dedupe identical hydration fetches across components mounted on the same page.
let clientQuoteCache: { key: string; at: number; quotes: Quote[] } | null = null;
let clientQuoteInflight: { key: string; promise: Promise<Quote[]> } | null = null;

async function fetchQuotesForHydration(symbolsKey: string, signal: AbortSignal): Promise<Quote[]> {
  const key = symbolsKey;
  if (clientQuoteCache && clientQuoteCache.key === key && Date.now() - clientQuoteCache.at < 15_000) {
    return clientQuoteCache.quotes;
  }
  if (clientQuoteInflight && clientQuoteInflight.key === key) return clientQuoteInflight.promise;
  const promise = fetch(`/api/market/quote?symbols=${encodeURIComponent(symbolsKey)}&hydrate=1`, { signal })
    .then(async (res) => {
      if (!res.ok) return [];
      const data = (await res.json()) as { quotes?: Quote[] };
      const quotes = Array.isArray(data.quotes) ? data.quotes : [];
      if (quotes.length) clientQuoteCache = { key, at: Date.now(), quotes };
      return quotes;
    })
    .catch(() => [])
    .finally(() => {
      if (clientQuoteInflight?.promise === promise) clientQuoteInflight = null;
    });
  clientQuoteInflight = { key, promise };
  return promise;
}

/**
 * Takes the server-rendered quotes, hydrates them with the best available
 * provider quotes from /api/market/quote, and nudges prices with small ticks
 * between refreshes so the tape feels live. The dataMode/source badge always
 * reflects the provider response (live, delayed or demo).
 */
export function useLiveQuotes(initial: Quote[], intervalMs = 2500) {
  const [state, setState] = useState<LiveState>({ quotes: initial, dirs: {}, lastUpdate: 0 });
  const symbolsKey = useMemo(() => initial.map((q) => q.symbol).join(","), [initial]);

  useEffect(() => {
    setState({ quotes: initial, dirs: {}, lastUpdate: 0 });
  }, [initial]);

  useEffect(() => {
    if (!symbolsKey) return;
    let cancelled = false;
    let controller: AbortController | null = null;

    async function refresh() {
      controller?.abort();
      controller = new AbortController();
      try {
        const fetched = await fetchQuotesForHydration(symbolsKey, controller.signal);
        if (cancelled || !fetched.length) return;
        const incoming = new Map(fetched.map((q) => [q.symbol, q]));
        setState((prev) => ({
          ...prev,
          quotes: prev.quotes.map((q) => incoming.get(q.symbol) ?? q),
          lastUpdate: Date.now(),
        }));
      } catch {
        // Keep the last rendered quotes if the network request is aborted or fails.
      }
    }

    refresh();
    const id = setInterval(refresh, 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
      controller?.abort();
    };
  }, [symbolsKey]);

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
