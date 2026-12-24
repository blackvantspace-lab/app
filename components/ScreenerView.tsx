"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useActionState } from "react";
import { cn, formatPct, formatPrice, formatUpdatedTime, MARKET_LABEL, SIGNAL_LABELS } from "@/lib/format";
import type { DataMode, Levels, Market, SignalType, TradePlan } from "@/lib/types";
import { DataModeBadge } from "./DataModeBadge";
import { IconArrow, IconSearch } from "./Icons";
import { SignalBadge } from "./SignalBadge";
import { exportScreenerCsvAction, type ExportState, type ScreenerCsvRow } from "@/lib/members/actions";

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
  updatedAt?: number;
  /** Locked (preview) rows carry price data only — no engine output. */
  locked?: boolean;
  signal?: SignalType;
  score?: number;
  confidence?: number;
  rsi?: number;
  levels?: Levels;
  plan?: TradePlan;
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

interface ScreenerViewProps {
  items: ScreenerItem[];
  /** True when the member's Analysis Wallet is below the full-view cost. */
  locked?: boolean;
  /** feature_pricing.screener_full cost (BVcredit) — shown on the unlock card. */
  unlockCost?: number;
  /** Current BVsmart Analysis Wallet balance (BVcredit). */
  balance?: number;
  /** Market breadth counts for the free teaser (locked mode). */
  breadth?: Record<SignalType, number>;
  /** Total catalog size for the footer ("Showing X of N instruments"). */
  totalCount?: number;
  /** feature_pricing.screener_export cost (BVcredit) — shown on the export button. */
  exportCost?: number;
}

function buildCsv(rows: ScreenerCsvRow[]) {
  const header = ["Symbol", "Name", "Market", "Price", "ChangePct", "Signal", "Score", "Confidence", "RSI", "Support", "Resistance", "PlanDirection"];
  const lines = rows.map((i) =>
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
      i.support,
      i.resistance,
      i.planDirection,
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

export function ScreenerView({
  items,
  locked = false,
  unlockCost = 5,
  balance = 0,
  breadth,
  totalCount,
  exportCost = 10,
}: ScreenerViewProps) {
  const [market, setMarket] = useState<MarketTab>("all");
  const [signal, setSignal] = useState<SignalFilter>("ALL");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("score_desc");
  const [exportId, setExportId] = useState("");

  const [exportState, exportAction, exportPending] = useActionState<ExportState, FormData>(
    exportScreenerCsvAction,
    {},
  );

  // Per-attempt export nonce: retries of the same click never double-charge;
  // a fresh nonce is issued after every successful export.
  useEffect(() => {
    setExportId(crypto.randomUUID());
  }, []);
  useEffect(() => {
    if (exportState.rows?.length) {
      buildCsv(exportState.rows);
      setExportId(crypto.randomUUID());
    }
  }, [exportState]);

  const counts = useMemo<Record<SignalType, number>>(() => {
    if (breadth) return breadth;
    const base: Record<SignalType, number> = { STRONG_BUY: 0, BUY: 0, NEUTRAL: 0, SELL: 0, STRONG_SELL: 0 };
    for (const i of items) if (i.signal) base[i.signal] += 1;
    return base;
  }, [items, breadth]);

  const top = useMemo(() => {
    if (locked || !items.length) return null;
    const scored = items.filter((i) => typeof i.score === "number");
    if (!scored.length) return null;
    return [...scored].sort((a, b) => Math.abs(b.score!) - Math.abs(a.score!))[0];
  }, [items, locked]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((i) => {
      if (market !== "all" && i.market !== market) return false;
      if (!locked && signal !== "ALL" && i.signal !== signal) return false;
      if (q && !i.symbol.toLowerCase().includes(q) && !i.name.toLowerCase().includes(q)) return false;
      return true;
    });
    if (locked) return list; // Preview rows carry no score/confidence — keep catalog order.
    const sorted = [...list];
    switch (sort) {
      case "score_desc":
        sorted.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
        break;
      case "score_asc":
        sorted.sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
        break;
      case "confidence":
        sorted.sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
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
  }, [items, market, signal, query, sort, locked]);

  const updatedAt = items.reduce((latest, item) => Math.max(latest, item.updatedAt ?? 0), 0);
  const total = totalCount ?? items.length;

  return (
    <div>
      {/* Signal summary tiles — free Market Breadth teaser */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {SIGNALS.map((s) => {
          const active = !locked && signal === s;
          const tile = (
            <>
              <div className="flex items-center gap-2">
                <span className={cn("h-2 w-2 rounded-full", SIGNAL_TILE[s].dot)} />
                <span className="text-xs font-semibold tracking-wide text-muted uppercase">{SIGNAL_LABELS[s]}</span>
              </div>
              <p className="num mt-2.5 font-display text-3xl font-bold text-white">{counts[s]}</p>
              <p className="mt-1 text-[11px] text-faint">instruments</p>
            </>
          );
          if (locked) {
            return (
              <div key={s} className="card p-4 text-left sm:p-5" title="Market breadth — free teaser">
                {tile}
              </div>
            );
          }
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
              {tile}
            </button>
          );
        })}
      </div>

      {/* Highest conviction (unlocked) or unlock card (locked) */}
      {locked ? (
        <div className="card relative mt-4 overflow-hidden border-mint/20 bg-gradient-to-b from-mint/[0.07] to-transparent p-5 sm:p-6">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-mint/10 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <p className="label flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-mint animate-pulse-dot" /> Full screener locked
            </p>
            <h2 className="mt-2.5 font-display text-xl font-bold text-white">
              Unlock full Screener analysis — {unlockCost} BVcredit
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              Your BVsmart Analysis Wallet holds{" "}
              <span className="font-semibold text-fg">{balance.toLocaleString()} BVcredit</span> — the full 51-instrument
              screener (RSI, Confidence, Score, signals and trade plans) unlocks at {unlockCost} BVcredit. Below that,
              only the top {items.length} rows and market breadth are shown.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link href="/members/wallet" className="btn btn-primary inline-flex items-center gap-2">
                Transfer from Main Wallet <IconArrow className="h-4 w-4" />
              </Link>
              <span className="text-[11px] text-faint">1 USD = 100 BVcredit · no subscription</span>
            </div>
          </div>
        </div>
      ) : (
        top && (
          <div className="card relative mt-4 flex flex-col gap-4 overflow-hidden p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-mint/10 blur-3xl" aria-hidden="true" />
            <div className="relative">
              <p className="label flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-mint animate-pulse-dot" /> Highest conviction right now · 1D
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                <span className="font-display text-2xl font-bold text-white">{top.symbol}</span>
                {top.signal && <SignalBadge signal={top.signal} size="md" />}
                <span className="num text-sm text-muted">
                  score{" "}
                  <span className={cn("font-semibold", (top.score ?? 0) >= 0 ? "text-mint" : "text-bear")}>
                    {top.score! > 0 ? "+" : ""}
                    {top.score}
                  </span>{" "}
                  · {top.confidence}% confidence
                </span>
              </div>
              {top.plan && top.levels && (
                <p className="mt-2 max-w-xl text-sm text-muted">
                  {top.name}: {top.plan.direction === "long" ? "long" : "short"}-bias plan — entry{" "}
                  {formatPrice(top.plan.entry, top.decimals, top.prefix)}, stop{" "}
                  {formatPrice(top.plan.stopLoss, top.decimals, top.prefix)}, target{" "}
                  {formatPrice(top.plan.takeProfit1, top.decimals, top.prefix)}.
                </p>
              )}
            </div>
            <Link href={`/markets/${top.symbol}`} className="btn btn-primary relative w-full shrink-0 sm:w-auto">
              Open analysis <IconArrow className="h-4 w-4" />
            </Link>
          </div>
        )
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
            {!locked && (
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="Sort results"
                className="w-full rounded-xl border border-line bg-ink px-3 py-2 text-xs font-medium text-fg focus:border-mint/40 focus:outline-none sm:w-auto"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
            <form action={exportAction} className="w-full sm:w-auto">
              <input type="hidden" name="exportId" value={exportId} />
              <button
                type="submit"
                disabled={exportPending || (locked && visible.length === 0)}
                title={`Charges ${exportCost} BVcredit from your BVsmart Analysis Wallet`}
                className="w-full rounded-xl border border-line bg-white/[0.03] px-3 py-2 text-xs font-semibold text-fg transition-colors hover:border-mint/30 hover:text-mint disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
              >
                {exportPending ? "Charging…" : `Export CSV (${exportCost} BVcredit)`}
              </button>
            </form>
          </div>
        </div>

        {(exportState.error || exportState.message) && (
          <div className="border-b border-line px-4 py-3 sm:px-5">
            {exportState.error ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xs text-[#ffb3c0]">{exportState.error}</p>
                {exportState.cta && (
                  <Link
                    href={exportState.cta.href}
                    className="btn btn-primary inline-flex !h-8 !px-3 !py-0 text-[11px] font-semibold"
                  >
                    {exportState.cta.label} →
                  </Link>
                )}
              </div>
            ) : (
              <p className="text-xs text-mint">{exportState.message}</p>
            )}
          </div>
        )}

        <p className="px-4 pt-3 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
        <div className="w-full max-w-full overflow-x-auto">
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
                const rowLocked = locked || i.locked === true;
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
                    {rowLocked ? (
                      <>
                        <td className="px-3 py-3.5 text-right text-sm text-faint select-none" title="Locked — unlock the full screener">
                          <span className="rounded bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-faint uppercase">Locked</span>
                        </td>
                        <td className="px-3 py-3.5 text-faint select-none">
                          <span className="block h-1.5 w-20 rounded-full bg-white/[0.06]" />
                        </td>
                        <td className="px-3 py-3.5 text-faint select-none">
                          <span className="block h-1.5 w-24 rounded-full bg-white/[0.06]" />
                        </td>
                        <td className="px-3 py-3.5 text-right text-faint select-none">—</td>
                        <td className="py-3.5 pr-5 text-right">
                          <Link
                            href="/members/wallet"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-mint transition-colors hover:text-white"
                          >
                            Unlock <span aria-hidden="true">→</span>
                          </Link>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className={cn("num px-3 py-3.5 text-right text-sm", (i.rsi ?? 50) >= 70 || (i.rsi ?? 50) <= 30 ? "font-semibold text-amber" : "text-fg/80")}>
                          {(i.rsi ?? 0).toFixed(1)}
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.07]">
                              <span className="block h-full rounded-full bg-gradient-to-r from-mint-2 to-mint" style={{ width: `${i.confidence ?? 0}%` }} />
                            </span>
                            <span className="num text-xs text-muted">{i.confidence ?? 0}%</span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="relative h-1.5 w-24 rounded-full bg-gradient-to-r from-bear/60 via-white/15 to-mint/70">
                              <span
                                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-white"
                                style={{ left: `${Math.max(3, Math.min(97, (((i.score ?? 0) + 100) / 200) * 100))}%` }}
                              />
                            </span>
                            <span className={cn("num w-8 text-right text-sm font-semibold", (i.score ?? 0) >= 15 ? "text-mint" : (i.score ?? 0) <= -15 ? "text-bear" : "text-muted")}>
                              {(i.score ?? 0) > 0 ? "+" : ""}
                              {i.score ?? 0}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right">
                          {i.signal ? <SignalBadge signal={i.signal} /> : "—"}
                        </td>
                        <td className="py-3.5 pr-5 text-right">
                          <Link
                            href={`/markets/${i.symbol}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-muted transition-colors group-hover:text-mint"
                          >
                            Analyse <span aria-hidden="true">→</span>
                          </Link>
                        </td>
                      </>
                    )}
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
            Showing {visible.length} of {total} instruments
            {locked && " · full screener locked"}
            {!locked && ` · sorted by ${SORTS.find((s) => s.key === sort)?.label.toLowerCase()}`}
          </span>
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span>Status per instrument</span>
            {updatedAt > 0 && <span>· Updated {formatUpdatedTime(updatedAt)}</span>}
            <span>· 1D timeframe · scores from −100 to +100</span>
          </span>
        </div>
      </div>
    </div>
  );
}