"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn, changeColorClass, formatPct, formatPrice } from "@/lib/format";
import { INSTRUMENTS, INSTRUMENT_COUNTS } from "@/lib/instruments";
import type { Market, Quote } from "@/lib/types";
import { SymbolBadge, ChangeLegend } from "@/components/SymbolBadge";
import { IconChart, IconSparkles } from "@/components/Icons";

interface TerminalHeatmapSidebarProps {
  /** Canonical full symbol currently displayed (BTCUSD, USDJPY, AAPL…). */
  activeSymbol: string;
  onSymbolChange: (symbol: string) => void;
  /** Shared live quote snapshot from the terminal state hook. */
  quotes: Quote[];
  isAuthenticated: boolean;
  /** Main Wallet balance (BVcredit). */
  mainCredits: number;
  /** BVsmart Analysis Wallet balance (BVcredit). */
  analysisCredits: number;
}

type AssetFilter = "all" | Market;

export function TerminalHeatmapSidebar({
  activeSymbol,
  onSymbolChange,
  quotes,
  isAuthenticated,
  mainCredits,
  analysisCredits,
}: TerminalHeatmapSidebarProps) {
  const [viewMode, setViewMode] = useState<"list" | "heatmap">("heatmap");
  const [assetFilter, setAssetFilter] = useState<AssetFilter>("all");

  // Tiles display short codes (BTC, JPY, EUR…) but always emit the canonical
  // full symbol (BTCUSD, USDJPY, EURUSD…) so the shared terminal state,
  // /api/market routes and every panel stay in sync.
  const quoteMap = useMemo(() => new Map(quotes.map((q) => [q.symbol, q])), [quotes]);

  // Full pair name for the short-code tooltip (EURJPY -> EUR/JPY, USDCHF ->
  // USD/CHF, NZDUSD -> NZD/USD, USDCAD -> USD/CAD …). Stocks pass through.
  const pairLabel = (symbol: string) => {
    const s = symbol.toUpperCase();
    return /^[A-Z]{6}$/.test(s) ? `${s.slice(0, 3)}/${s.slice(3)}` : s;
  };

  const visible = useMemo(
    () => (assetFilter === "all" ? INSTRUMENTS : INSTRUMENTS.filter((i) => i.market === assetFilter)),
    [assetFilter],
  );

  const FILTERS: Array<{ id: AssetFilter; label: string }> = [
    { id: "all", label: `All ${INSTRUMENTS.length}` },
    { id: "forex", label: `FX ${INSTRUMENT_COUNTS.forex}` },
    { id: "crypto", label: `Crypto ${INSTRUMENT_COUNTS.crypto}` },
    { id: "stocks", label: `Stocks ${INSTRUMENT_COUNTS.stocks}` },
  ];

  // Heatmap tile tint — blue-positive / red-negative / slate-neutral.
  const tileTint = (changePct: number) => {
    if (changePct > 0) return "bg-sky-500/10";
    if (changePct < 0) return "bg-bear/10";
    return "bg-white/[0.02]";
  };

  return (
    <aside
      className="flex h-full w-[240px] max-w-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-line bg-[#0B0F14]"
      aria-label="Watchlist sidebar"
    >
      {/* ============================================================
          TOP MENU — BlackVant product navigation
          ============================================================ */}
      <div className="flex flex-col items-start gap-1 px-3 py-3 border-b border-line bg-[#0B0F14]">
        <div className="flex w-full items-center gap-1" aria-label="Terminal navigation">
          <span
            aria-current="page"
            className="relative flex items-center gap-1.5 rounded-lg border border-gold/30 bg-gold/15 px-2.5 py-1.5 text-xs font-semibold text-gold"
          >
            <IconChart className="h-4 w-4 shrink-0" />
            <span>Trading</span>
            <span className="absolute right-1 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-gold" />
          </span>
          <Link
            href="/members/analysis"
            title="BVsmart Analysis — PAYG AI Analyst (5 BVcredit per message)"
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-white/[0.04] hover:text-fg"
          >
            <IconSparkles className="h-4 w-4 shrink-0" />
            <span>BVsmart Analysis</span>
          </Link>
        </div>

        {/* Wallets — real balances, links to Wallet & Transfers */}
        <Link
          href={isAuthenticated ? "/members/wallet" : "/login?next=/members/wallet"}
          title={isAuthenticated ? "Open Wallet & Transfers" : "Sign in to view your wallets"}
          className="mt-1 flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-white/[0.02] px-2.5 py-2 transition-colors hover:bg-white/[0.05]"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Wallets</span>
          {isAuthenticated ? (
            <span className="font-mono text-[10px] tabular-nums text-faint">
              Main <span className="font-semibold text-gold">{mainCredits.toFixed(0)}</span>
              <span className="px-1 text-line">·</span>
              Analysis <span className="font-semibold text-mint">{analysisCredits.toFixed(0)}</span>
              <span className="pl-0.5">BVC</span>
            </span>
          ) : (
            <span className="text-[10px] font-semibold text-gold">Sign in</span>
          )}
        </Link>

        {/* List / Heatmap toggle */}
        <div className="flex items-center gap-1 mt-2">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "list"}
            onClick={() => setViewMode("list")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              viewMode === "list" ? "bg-gold text-ink" : "text-muted hover:text-fg hover:bg-white/[0.04]",
            )}
          >
            List
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "heatmap"}
            onClick={() => setViewMode("heatmap")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              viewMode === "heatmap" ? "bg-gold text-ink" : "text-muted hover:text-fg hover:bg-white/[0.04]",
            )}
          >
            Heatmap
          </button>
        </div>
      </div>

      {/* ============================================================
          WATCHLIST HEADER + LEGEND + ASSET FILTER
          ============================================================ */}
      <div className="border-b border-line bg-[#0B0F14]">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex items-center gap-1">
            <span className="font-display text-sm font-bold text-fg uppercase tracking-wide">Watchlist</span>
            <span className="text-[10px] text-muted">{visible.length}/{INSTRUMENTS.length}</span>
          </div>
          <span className="text-[10px] text-muted font-mono">24H CHANGE</span>
        </div>
        <div className="flex items-center justify-between gap-2 px-3 pb-1.5">
          <ChangeLegend />
        </div>
        <div className="flex items-center gap-1 px-2 pb-2" role="tablist" aria-label="Asset class filter">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={assetFilter === f.id}
              onClick={() => setAssetFilter(f.id)}
              className={cn(
                "rounded-md px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap",
                assetFilter === f.id
                  ? "bg-gold/15 text-gold border border-gold/30"
                  : "text-muted hover:text-fg hover:bg-white/[0.04]",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* ============================================================
          HEATMAP / LIST VIEW
          ============================================================ */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {viewMode === "heatmap" ? (
          <div className="grid grid-cols-3 gap-1 p-2">
            {visible.map((inst) => {
              const q = quoteMap.get(inst.symbol);
              const changePct = q ? q.changePct : 0;
              const isActive = inst.symbol === activeSymbol;

              return (
                <button
                  key={inst.symbol}
                  type="button"
                  onClick={() => onSymbolChange(inst.symbol)}
                  className={cn(
                    "flex flex-col items-center gap-1 px-1 py-1.5 rounded-md border transition-all duration-150",
                    isActive
                      ? "border-gold border-gold/40 bg-gold/5"
                      : cn("border-transparent hover:bg-white/[0.06]", tileTint(changePct)),
                  )}
                  aria-current={isActive ? "true" : "false"}
                  aria-label={`${pairLabel(inst.symbol)}: ${formatPct(changePct)}`}
                  title={`${pairLabel(inst.symbol)} — ${formatPct(changePct)}`}
                >
                  <SymbolBadge symbol={inst.symbol} market={inst.market} size="sm" />
                  <span
                    className={cn(
                      "font-mono tabular-nums text-[10px] font-semibold",
                      changePct < 0 ? "text-[#ff8a9a]" : changeColorClass(changePct),
                    )}
                  >
                    {changePct > 0 ? "+" : ""}{changePct.toFixed(1)}%
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-line/50 px-2">
            {visible.map((inst) => {
              const q = quoteMap.get(inst.symbol);
              const changePct = q ? q.changePct : 0;
              const isActive = inst.symbol === activeSymbol;

              return (
                <button
                  key={inst.symbol}
                  type="button"
                  onClick={() => onSymbolChange(inst.symbol)}
                  className={cn(
                    "flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg transition-colors",
                    isActive
                      ? "bg-gold/10 border border-gold/40"
                      : "hover:bg-white/[0.03]",
                  )}
                  aria-current={isActive ? "true" : "false"}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <SymbolBadge symbol={inst.symbol} market={inst.market} size="md" />
                    <div className="min-w-0">
                      <span className="block truncate font-semibold text-fg">{inst.symbol}</span>
                      <span className="block text-[10px] text-muted uppercase tracking-wide">{inst.market}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="num font-semibold text-[12px] text-fg">
                      {formatPrice(q?.price ?? inst.base, inst.decimals, inst.prefix)}
                    </span>
                    <span className={cn("num text-[10px] font-medium", changeColorClass(changePct))}>
                      {changePct > 0 ? "+" : ""}{changePct.toFixed(2)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}