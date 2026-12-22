"use client";

import { useEffect, useMemo, useState } from "react";
import { INSTRUMENTS } from "@/lib/instruments";
import type { Quote } from "@/lib/types";

export type TickDir = 1 | -1 | 0;

interface LiveState {
  quotes: Quote[];
  dirs: Record<string, TickDir>;
  lastUpdate: number;
  updatedAt: number;
}

type QuoteStore = {
  quotes: Map<string, Quote>;
  updatedAt: number;
  listeners: Set<() => void>;
  timer: ReturnType<typeof setInterval> | null;
  fetching: boolean;
  started: boolean;
};

type QuoteGlobals = { __bvClientQuoteStore?: QuoteStore };
const quoteGlobals = globalThis as unknown as QuoteGlobals;
const store: QuoteStore =
  quoteGlobals.__bvClientQuoteStore ??
  {
    quotes: new Map<string, Quote>(),
    updatedAt: 0,
    listeners: new Set<() => void>(),
    timer: null,
    fetching: false,
    started: false,
  };
quoteGlobals.__bvClientQuoteStore = store;

const ALL_SYMBOLS = INSTRUMENTS.map((i) => i.symbol).join(",");
const REFRESH_MS = 30_000;

function notify() {
  for (const listener of store.listeners) listener();
}

async function refreshQuotes() {
  if (typeof window === "undefined" || store.fetching) return;
  store.fetching = true;
  try {
    // One shared, quota-safe public quote request for every component on the page.
    const res = await fetch(`/api/market/quote?symbols=${encodeURIComponent(ALL_SYMBOLS)}&hydrate=1`);
    if (!res.ok) return;
    const data = (await res.json()) as { quotes?: Quote[]; updatedAt?: number };
    if (!Array.isArray(data.quotes) || !data.quotes.length) return;
    let latest = 0;
    for (const quote of data.quotes) {
      store.quotes.set(quote.symbol, quote);
      latest = Math.max(latest, quote.updatedAt ?? 0);
    }
    store.updatedAt = latest || data.updatedAt || Date.now();
    notify();
  } catch {
    // Keep the last known quotes when the network is unavailable.
  } finally {
    store.fetching = false;
  }
}

function ensureStarted() {
  if (typeof window === "undefined" || store.started) return;
  store.started = true;
  void refreshQuotes();
  store.timer = setInterval(() => void refreshQuotes(), REFRESH_MS);
}

/**
 * Shares one client-side quote snapshot across the ticker, hero, watchlist,
 * markets and analysis views so every section shows the same price, mode and
 * update time. No cosmetic random jitter is applied.
 */
export function useLiveQuotes(initial: Quote[], _intervalMs = 2500): LiveState {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1);
    store.listeners.add(listener);
    ensureStarted();
    return () => {
      store.listeners.delete(listener);
    };
  }, []);

  const quotes = useMemo(
    () => initial.map((quote) => store.quotes.get(quote.symbol) ?? quote),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initial, version],
  );

  const updatedAt = useMemo(
    () => quotes.reduce((latest, quote) => Math.max(latest, quote.updatedAt ?? 0), store.updatedAt),
    [quotes],
  );

  return { quotes, dirs: {}, lastUpdate: updatedAt, updatedAt };
}
