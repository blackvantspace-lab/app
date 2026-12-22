"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";
import { cn, formatPct, formatPrice, MARKET_LABEL } from "@/lib/format";
import type { DataMode, Market, MarketRow } from "@/lib/types";
import { DataModeBadge } from "./DataModeBadge";
import { IconSearch } from "./Icons";
import { SignalBadge } from "./SignalBadge";
import { Sparkline } from "./Sparkline";

type Tab = Market | "all";
type SortKey = "default" | "score" | "movers" | "symbol";

const TABS: Array<{ key: Tab; label: string }> = [
  { key: "all", label: "All markets" },
  { key: "forex", label: "Forex" },
  { key: "crypto", label: "Crypto" },
  { key: "stocks", label: "Stocks" },
];

const SORTS: Array<{ key: SortKey; label: string }> = [
  { key: "default", label: "Default order" },
  { key: "score", label: "Highest conviction" },
  { key: "movers", label: "Biggest movers" },
  { key: "symbol", label: "Symbol A–Z" },
];

export function MarketsExplorer({ rows, initialMarket = "all" }: { rows: MarketRow[]; initialMarket?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialMarket);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("default");

  const initialQuotes = useMemo(() => rows.map((r) => r.quote), [rows]);
  const { quotes, dirs, lastUpdate } = useLiveQuotes(initialQuotes, 2500);
  const liveMap = useMemo(() => new Map(quotes.map((q) => [q.symbol, q])), [quotes]);

  const summary = useMemo(() => {
    const build = (market: Tab) => {
      const subset = rows.filter((r) => market === "all" || r.quote.market === market);
      const bullish = subset.filter((r) => r.brief.score >= 15).length;
      const bearish = subset.filter((r) => r.brief.score <= -15).length;
      const avg = subset.reduce((acc, r) => acc + (liveMap.get(r.quote.symbol)?.changePct ?? r.quote.changePct), 0) / Math.max(1, subset.length);
      return { count: subset.length, bullish, bearish, neutral: subset.length - bullish - bearish, avg };
    };
    return { all: build("all"), forex: build("forex"), crypto: build("crypto"), stocks: build("stocks") };
  }, [rows, liveMap]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.filter((r) => {
      if (tab !== "all" && r.quote.market !== tab) return false;
      if (q && !r.quote.symbol.toLowerCase().includes(q) && !r.quote.name.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sort === "score") list = [...list].sort((a, b) => b.brief.score - a.brief.score);
    else if (sort === "movers") {
      list = [...list].sort(
        (a, b) => Math.abs(liveMap.get(b.quote.symbol)?.changePct ?? b.quote.changePct) - Math.abs(liveMap.get(a.quote.symbol)?.changePct ?? a.quote.changePct),
      );
    } else if (sort === "symbol") list = [...list].sort((a, b) => a.quote.symbol.localeCompare(b.quote.symbol));
    return list;
  }, [rows, tab, query, sort, liveMap]);

  const modes = (["live", "delayed", "demo"] as DataMode[]).filter((m) => rows.some((r) => r.quote.dataMode === m));

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TABS.map((t) => {
          const s = summary[t.key];
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "card card-hover p-4 text-left transition-colors sm:p-5",
                active && "!border-mint/40 bg-mint/[0.04]",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-white">{t.label}</span>
                <span className={cn("num text-xs font-semibold", s.avg >= 0 ? "text-mint" : "text-bear")}>
                  {s.count > 0 ? formatPct(s.avg) : "—"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-faint">
                {s.count} instruments · average session move
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="rounded-full bg-mint/10 px-2 py-0.5 font-semibold text-mint">{s.bullish} bullish</span>
                <span className="rounded-full bg-white/5 px-2 py-0.5 font-semibold text-muted">{s.neutral} neutral</span>
                <span className="rounded-full bg-bear/10 px-2 py-0.5 font-semibold text-bear">{s.bearish} bearish</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="card mt-6 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between sm:px-5">
          <div className="relative w-full lg:max-w-xs">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search symbol or name…"
              aria-label="Search instruments"
              className="w-full rounded-xl border border-line bg-ink/70 py-2.5 pl-9 pr-3 text-sm text-fg placeholder:text-faint focus:border-mint/40 focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar" role="tablist" aria-label="Market filter">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    tab === t.key ? "bg-mint text-ink" : "border border-line bg-white/[0.02] text-muted hover:text-fg",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <label className="sm:ml-auto">
              <span className="sr-only">Sort instruments</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="w-full rounded-full border border-line bg-ink px-3 py-2 text-xs font-medium text-fg focus:border-mint/40 focus:outline-none sm:w-auto"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <p className="px-4 pt-3 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-[10px] font-semibold tracking-[0.16em] text-faint uppercase">
                <th className="py-3 pl-4 pr-3 font-semibold sm:pl-5">Instrument</th>
                <th className="px-3 py-3 text-right font-semibold">Price</th>
                <th className="px-3 py-3 text-right font-semibold">24h</th>
                <th className="hidden px-3 py-3 text-center font-semibold md:table-cell">Trend (40D)</th>
                <th className="hidden px-3 py-3 text-right font-semibold lg:table-cell">RSI</th>
                <th className="px-3 py-3 text-right font-semibold">Score</th>
                <th className="px-3 py-3 text-right font-semibold">AI signal</th>
                <th className="w-10 py-3 pr-4 sm:pr-5" aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const q = liveMap.get(row.quote.symbol) ?? row.quote;
                const up = q.changePct >= 0;
                const dir = dirs[q.symbol] ?? 0;
                const score = row.brief.score;
                return (
                  <tr key={q.symbol} className="group border-b border-white/[0.05] transition-all duration-200 last:border-b-0 hover:bg-white/[0.04] hover:shadow-[inset_2px_0_0_rgba(0, 229, 204,0.7)]">
                    <td className="py-3 pl-4 pr-3 sm:pl-5">
                      <Link href={`/markets/${q.symbol}`} className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-white/[0.03] text-[11px] font-bold text-fg transition-colors group-hover:border-mint/30 group-hover:text-mint">
                          {q.symbol.slice(0, 2)}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-fg group-hover:text-mint">{q.symbol}</span>
                            <span className="rounded border border-line px-1.5 py-px text-[9px] font-semibold tracking-wider text-faint uppercase">
                              {MARKET_LABEL[q.market]}
                            </span>
                          </span>
                          <span className="mt-0.5 block max-w-[170px] truncate text-xs text-muted sm:max-w-[220px]">{q.name}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className={cn("num text-sm font-medium transition-colors duration-500", dir > 0 ? "text-mint" : dir < 0 ? "text-bear" : "text-fg")}>
                        {formatPrice(q.price, q.decimals, q.prefix)}
                      </span>
                    </td>
                    <td className={cn("num px-3 py-3 text-right text-sm font-semibold", up ? "text-mint" : "text-bear")}>
                      {formatPct(q.changePct)}
                    </td>
                    <td className="hidden px-3 py-3 md:table-cell">
                      <div className="flex justify-center">
                        <Sparkline data={row.spark} width={96} height={28} autoColor />
                      </div>
                    </td>
                    <td className="num hidden px-3 py-3 text-right text-sm text-fg/80 lg:table-cell">{row.brief.rsi.toFixed(1)}</td>
                    <td className="px-3 py-3 text-right">
                      <span className={cn("num text-sm font-semibold", score >= 15 ? "text-mint" : score <= -15 ? "text-bear" : "text-muted")}>
                        {score > 0 ? "+" : ""}
                        {score}
                      </span>
                      <span className="block text-[10px] text-faint">{row.brief.confidence}% conf.</span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <SignalBadge signal={row.brief.signal} />
                    </td>
                    <td className="py-3 pr-4 text-right sm:pr-5">
                      <Link href={`/markets/${q.symbol}`} aria-label={`Analyse ${q.symbol}`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-faint transition-colors hover:bg-white/[0.04] group-hover:text-mint">
                        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true"><path d="M5 3l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center text-sm text-muted">
                    No instruments match <span className="text-fg">“{query}”</span>. Try a different symbol, name or market.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 border-t border-line px-4 py-3.5 text-xs text-faint sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <span>
            Showing {visible.length} of {rows.length} instruments · 1D signals · RSI(14)
          </span>
          <span className="inline-flex flex-wrap items-center gap-1.5">
            {modes.map((mode) => (
              <DataModeBadge
                key={mode}
                mode={mode}
                source={rows.find((r) => r.quote.dataMode === mode)?.quote.source}
                compact
              />
            ))}
            <span>· {lastUpdate > 0 ? "prices ticking" : "connecting…"}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
