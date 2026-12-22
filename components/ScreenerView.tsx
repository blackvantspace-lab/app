"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn, formatPct, formatPrice, formatUpdatedTime, MARKET_LABEL, SIGNAL_LABELS } from "@/lib/format";
import type { DataMode, Levels, Market, SignalType, TradePlan } from "@/lib/types";
import { summarizeDataModes } from "@/lib/market/public";
import { DataModeBadge } from "./DataModeBadge";
import { IconArrow, IconSearch } from "./Icons";
import { SignalBadge } from "./SignalBadge";

export interface ScreenerItem {
  symbol: string;
  name: string;
  market: Market;
  price: number;
  changePct: number;
  decimals: number;
  prefix: string;
  source: string;
  dataMode: DataMode;
  signal: SignalType;
  score: number;
  confidence: number;
  rsi: number;
  levels: Levels;
  plan: TradePlan;
  updatedAt?: number;
}

type MarketTab = Market | "all";
type SignalFilter = SignalType | "ALL";
type SortKey = "score_desc" | "score_asc" | "gainers" | "losers" | "symbol" | "confidence";

const SIGNALS: SignalType[] = ["STRONG_BUY", "BUY", "NEUTRAL", "SELL", "STRONG_SELL"];

const SIGNAL_TILE: Record<SignalType, { dot: string; active: string }> = {
  STRONG_BUY: { dot: "bg-mint", active: "border-mint/45 bg-mint/[0.07]" },
  BUY: { dot: "bg-mint/70", active: "border-mint/30 bg-mint/[0.05]" },
  NEUTRAL: { dot: "bg-muted/70", active: "border-white/25 bg-white/[0.05]" },
  SELL: { dot: "bg-bear/80", active: "border-bear/35 bg-bear/[0.07]" },
  STRONG_SELL: { dot: "bg-bear", active: "border-bear/50 bg-bear/[0.1]" },
};

const MARKET_TABS: Array<{ key: MarketTab; label: string }> = [
  { key: "all", label: "All" },
  { key: "forex", label: "Forex" },
  { key: "crypto", label: "Crypto" },
  { key: "stocks", label: "Stocks" },
];

const SORTS: Array<{ key: SortKey; label: string }> = [
  { key: "score_desc", label: "Score: high to low" },
  { key: "score_asc", label: "Score: low to high" },
  { key: "confidence", label: "Highest confidence" },
  { key: "gainers", label: "Top gainers" },
  { key: "losers", label: "Top losers" },
  { key: "symbol", label: "Symbol A–Z" },
];

export function ScreenerView({ items }: { items: ScreenerItem[] }) {
  const [market, setMarket] = useState<MarketTab>("all");
  const [signal, setSignal] = useState<SignalFilter>("ALL");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("score_desc");

  const counts = useMemo(() => {
    const base: Record<SignalType, number> = { STRONG_BUY: 0, BUY: 0, NEUTRAL: 0, SELL: 0, STRONG_SELL: 0 };
    for (const i of items) base[i.signal] += 1;
    return base;
  }, [items]);

  const top = useMemo(() => {
    if (!items.length) return null;
    return [...items].sort((a, b) => Math.abs(b.score) - Math.abs(a.score))[0];
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((i) => {
      if (market !== "all" && i.market !== market) return false;
      if (signal !== "ALL" && i.signal !== signal) return false;
      if (q && !i.symbol.toLowerCase().includes(q) && !i.name.toLowerCase().includes(q)) return false;
      return true;
    });
    const sorted = [...list];
    switch (sort) {
      case "score_desc":
        sorted.sort((a, b) => b.score - a.score);
        break;
      case "score_asc":
        sorted.sort((a, b) => a.score - b.score);
        break;
      case "confidence":
        sorted.sort((a, b) => b.confidence - a.confidence);
        break;
      case "gainers":
        sorted.sort((a, b) => b.changePct - a.changePct);
        break;
      case "losers":
        sorted.sort((a, b) => a.changePct - b.changePct);
        break;
      case "symbol":
        sorted.sort((a, b) => a.symbol.localeCompare(b.symbol));
        break;
    }
    return sorted;
  }, [items, market, signal, query, sort]);

  function exportCsv() {
    const header = ["Symbol", "Name", "Market", "Price", "ChangePct", "Signal", "Score", "Confidence", "RSI", "Support", "Resistance", "PlanDirection"];
    const lines = visible.map((i) =>
      [
        i.symbol,
        `"${i.name.replace(/"/g, '""')}"`,
        i.market,
        i.price,
        i.changePct,
        i.signal,
        i.score,
        i.confidence,
        i.rsi.toFixed(1),
        i.levels.support,
        i.levels.resistance,
        i.plan.direction,
      ].join(","),
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "blackvant-screener.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const summaryMode = summarizeDataModes(items.map((i) => i.dataMode));
  const updatedAt = items.reduce((latest, item) => Math.max(latest, item.updatedAt ?? 0), 0);

  return (
    <div>
      {/* Signal summary tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {SIGNALS.map((s) => {
          const active = signal === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setSignal(active ? "ALL" : s)}
              aria-pressed={active}
              className={cn(
                "card card-hover p-4 text-left transition-colors sm:p-5",
                active ? SIGNAL_TILE[s].active : "hover:border-white/20",
              )}
            >
              <div className="flex items-center gap-2">
                <span className={cn("h-2 w-2 rounded-full", SIGNAL_TILE[s].dot)} />
                <span className="text-xs font-semibold tracking-wide text-muted uppercase">{SIGNAL_LABELS[s]}</span>
              </div>
              <p className="num mt-2.5 font-display text-3xl font-bold text-white">{counts[s]}</p>
              <p className="mt-1 text-[11px] text-faint">instruments</p>
            </button>
          );
        })}
      </div>

      {/* Highest conviction */}
      {top && (
        <div className="card relative mt-4 flex flex-col gap-4 overflow-hidden p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-mint/10 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <p className="label flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-mint animate-pulse-dot" /> Highest conviction right now · 1D
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-3">
              <span className="font-display text-2xl font-bold text-white">{top.symbol}</span>
              <SignalBadge signal={top.signal} size="md" />
              <span className="num text-sm text-muted">
                score <span className={cn("font-semibold", top.score >= 0 ? "text-mint" : "text-bear")}>{top.score > 0 ? "+" : ""}{top.score}</span> · {top.confidence}% confidence
              </span>
            </div>
            <p className="mt-2 max-w-xl text-sm text-muted">
              {top.name}: {top.plan.direction === "long" ? "long" : "short"}-bias plan — entry {formatPrice(top.plan.entry, top.decimals, top.prefix)}, stop {formatPrice(top.plan.stopLoss, top.decimals, top.prefix)}, target {formatPrice(top.plan.takeProfit1, top.decimals, top.prefix)}.
            </p>
          </div>
          <Link href={`/markets/${top.symbol}`} className="btn btn-primary relative shrink-0">
            Open analysis <IconArrow className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* Controls + table */}
      <div className="card mt-4 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center xl:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Market filter">
              {MARKET_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={market === t.key}
                  onClick={() => setMarket(t.key)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    market === t.key ? "bg-mint text-ink" : "border border-line bg-white/[0.02] text-muted hover:text-fg",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {(signal !== "ALL" || query) && (
              <button
                type="button"
                onClick={() => {
                  setSignal("ALL");
                  setQuery("");
                }}
                className="rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-bear/40 hover:text-bear"
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1 sm:flex-none">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search symbol or name…"
                aria-label="Search instruments"
                className="w-full rounded-xl border border-line bg-ink/70 py-2 pl-9 pr-3 text-sm text-fg placeholder:text-faint focus:border-mint/40 focus:outline-none"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort results"
              className="rounded-xl border border-line bg-ink px-3 py-2 text-xs font-medium text-fg focus:border-mint/40 focus:outline-none"
            >
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={exportCsv}
              disabled={visible.length === 0}
              className="rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-xs font-semibold text-fg transition-colors hover:border-mint/30 hover:text-mint disabled:cursor-not-allowed disabled:opacity-40"
            >
              Export CSV
            </button>
          </div>
        </div>

        <p className="px-4 pt-3 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line text-[10px] font-semibold tracking-[0.16em] text-faint uppercase">
                <th className="w-12 py-3 pl-5 pr-2 font-semibold">#</th>
                <th className="px-3 py-3 font-semibold">Instrument</th>
                <th className="px-3 py-3 text-right font-semibold">Price</th>
                <th className="px-3 py-3 text-right font-semibold">24h</th>
                <th className="px-3 py-3 text-right font-semibold">RSI</th>
                <th className="px-3 py-3 font-semibold">Confidence</th>
                <th className="px-3 py-3 font-semibold">Score</th>
                <th className="px-3 py-3 text-right font-semibold">Signal</th>
                <th className="w-24 py-3 pr-5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((i, idx) => {
                const up = i.changePct >= 0;
                return (
                  <tr key={i.symbol} className="group border-b border-white/[0.05] transition-colors last:border-b-0 hover:bg-white/[0.025]">
                    <td className="num py-3.5 pl-5 pr-2 text-sm text-faint">{String(idx + 1).padStart(2, "0")}</td>
                    <td className="px-3 py-3.5">
                      <Link href={`/markets/${i.symbol}`} className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-white/[0.03] text-[11px] font-bold text-fg transition-colors group-hover:border-mint/30 group-hover:text-mint">
                          {i.symbol.slice(0, 2)}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-fg group-hover:text-mint">{i.symbol}</span>
                            <span className="rounded border border-line px-1.5 py-px text-[9px] font-semibold tracking-wider text-faint uppercase">
                              {MARKET_LABEL[i.market]}
                            </span>
                          </span>
                          <span className="mt-0.5 block max-w-[190px] truncate text-xs text-muted">{i.name}</span>
                          <span className="mt-1 inline-flex">
                            <DataModeBadge mode={i.dataMode} compact />
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="num px-3 py-3.5 text-right text-sm font-medium text-fg">{formatPrice(i.price, i.decimals, i.prefix)}</td>
                    <td className={cn("num px-3 py-3.5 text-right text-sm font-semibold", up ? "text-mint" : "text-bear")}>{formatPct(i.changePct)}</td>
                    <td className={cn("num px-3 py-3.5 text-right text-sm", i.rsi >= 70 || i.rsi <= 30 ? "font-semibold text-amber" : "text-fg/80")}>
                      {i.rsi.toFixed(1)}
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.07]">
                          <span className="block h-full rounded-full bg-gradient-to-r from-mint-2 to-mint" style={{ width: `${i.confidence}%` }} />
                        </span>
                        <span className="num text-xs text-muted">{i.confidence}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="relative h-1.5 w-24 rounded-full bg-gradient-to-r from-bear/60 via-white/15 to-mint/70">
                          <span
                            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-white"
                            style={{ left: `${Math.max(3, Math.min(97, ((i.score + 100) / 200) * 100))}%` }}
                          />
                        </span>
                        <span className={cn("num w-8 text-right text-sm font-semibold", i.score >= 15 ? "text-mint" : i.score <= -15 ? "text-bear" : "text-muted")}>
                          {i.score > 0 ? "+" : ""}
                          {i.score}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <SignalBadge signal={i.signal} />
                    </td>
                    <td className="py-3.5 pr-5 text-right">
                      <Link
                        href={`/markets/${i.symbol}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-muted transition-colors group-hover:text-mint"
                      >
                        Analyse <span aria-hidden="true">→</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-16 text-center">
                    <p className="text-sm font-medium text-fg">No instruments match these filters.</p>
                    <p className="mt-1.5 text-xs text-muted">Try clearing the signal or market filter, or search another symbol.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSignal("ALL");
                        setMarket("all");
                        setQuery("");
                      }}
                      className="btn btn-ghost mt-5 !px-4 !py-2.5 !text-xs"
                    >
                      Reset screener
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 border-t border-line px-5 py-3.5 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
          <span>
            Showing {visible.length} of {items.length} instruments · sorted by {SORTS.find((s) => s.key === sort)?.label.toLowerCase()}
          </span>
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <DataModeBadge mode={summaryMode} compact />
            {updatedAt > 0 && <span>Updated {formatUpdatedTime(updatedAt)}</span>}
            <span>· 1D timeframe · scores from −100 to +100</span>
          </span>
        </div>
      </div>
    </div>
  );
}



