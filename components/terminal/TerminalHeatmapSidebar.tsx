"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn, formatPct, formatPrice } from "@/lib/format";
import { INSTRUMENTS } from "@/lib/instruments";
import { mapSymbolToShort } from "@/lib/market/symbols";
import type { Quote } from "@/lib/types";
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

export function TerminalHeatmapSidebar({
  activeSymbol,
  onSymbolChange,
  quotes,
  isAuthenticated,
  mainCredits,
  analysisCredits,
}: TerminalHeatmapSidebarProps) {
  const [viewMode, setViewMode] = useState<"list" | "heatmap">("heatmap");

  // Tiles display short codes (BTC, JPY, EUR…) but always emit the canonical
  // full symbol (BTCUSD, USDJPY, EURUSD…) so the shared terminal state,
  // /api/market routes and every panel stay in sync.
  const quoteMap = useMemo(() => new Map(quotes.map((q) => [q.symbol, q])), [quotes]);

  // Helper to get live quote data for heatmap color
  const getChangeColor = (changePct: number) => {
    if (changePct > 0) {
      return `bg-bull/20 border-bull/40 text-bull`;
    }
    return `bg-bear/20 border-bear/40 text-bear`;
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
            href="/members/analisis"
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
          WATCHLIST HEADER
          ============================================================ */}
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 bg-[#0B0F14]">
        <div className="flex items-center gap-1">
          <span className="font-display text-sm font-bold text-fg uppercase tracking-wide">Watchlist</span>
          <span className="text-[10px] text-muted">{INSTRUMENTS.length} symbols</span>
        </div>
        <span className="text-[10px] text-muted font-mono">24H CHANGE</span>
      </div>

      {/* ============================================================
          HEATMAP / LIST VIEW
          ============================================================ */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {viewMode === "heatmap" ? (
          <div className="grid grid-cols-3 gap-1 p-2">
            {INSTRUMENTS.map((inst) => {
              const q = quoteMap.get(inst.symbol);
              const changePct = q ? q.changePct : 0;
              const isActive = inst.symbol === activeSymbol;
              const colorClass = getChangeColor(changePct);
              const shortName = mapSymbolToShort(inst.symbol);

              return (
                <button
                  key={inst.symbol}
                  type="button"
                  onClick={() => onSymbolChange(inst.symbol)}
                  className={cn(
                    "flex flex-col items-center gap-1 px-1 py-1.5 rounded-md border transition-all duration-150",
                    isActive
                      ? "border-gold border-gold/40 bg-gold/5"
                      : "border-transparent hover:bg-white/[0.03]",
                    colorClass,
                  )}
                  aria-current={isActive ? "true" : "false"}
                  aria-label={`${inst.symbol}: ${formatPct(changePct)}`}
                >
                  <span className="font-display text-xs font-bold text-fg uppercase">{shortName}</span>
                  <span className={cn("font-mono tabular-nums text-[10px] font-semibold", changePct >= 0 ? "text-bull" : "text-bear")}>
                    {changePct >= 0 ? "+" : ""}{changePct.toFixed(1)}%
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-line/50 px-2">
            {INSTRUMENTS.map((inst) => {
              const q = quoteMap.get(inst.symbol);
              const changePct = q ? q.changePct : 0;
              const isActive = inst.symbol === activeSymbol;
              const colorClass = getChangeColor(changePct);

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
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-fg">{inst.symbol}</span>
                    <span className="text-[10px] text-muted uppercase tracking-wide">{inst.market}</span>
                  </div>
                  <div className="flex flex-col items-end gap-0.5">
                    <span className={cn("num font-semibold text-[12px]", changePct >= 0 ? "text-bull" : "text-bear")}>
                      {formatPrice(q?.price ?? inst.base, inst.decimals, inst.prefix)}
                    </span>
                    <span className={cn("num text-[10px] font-medium", changePct >= 0 ? "text-bull" : "text-bear")}>
                      {changePct >= 0 ? "+" : ""}{changePct.toFixed(2)}%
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