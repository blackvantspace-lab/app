"use client";

import { useState } from "react";
import Link from "next/link";
import { cn, formatCompact, formatPct, formatPrice } from "@/lib/format";
import { INSTRUMENTS } from "@/lib/instruments";
import type { Instrument, Market, SignalType, Analysis } from "@/lib/types";
import { SignalBadge } from "@/components/SignalBadge";
import { DataModeBadge } from "@/components/DataModeBadge";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import {
  IconChart,
  IconUsers,
  IconBolt,
  IconBookmark,
  IconSettings,
  IconFilter,
} from "@/components/Icons";
import dynamic from "next/dynamic";

const TerminalExplainability = dynamic(
  () => import("@/components/terminal/TerminalExplainability").then((m) => m.TerminalExplainability),
  {
    ssr: false,
    loading: () => <div className="card p-4 sm:p-5 animate-pulse space-y-3"><div className="h-4 w-1/3 bg-white/[0.04] rounded" /><div className="h-3 w-full bg-white/[0.04] rounded" /><div className="h-3 w-2/3 bg-white/[0.04] rounded" /></div>,
  }
);

interface WatchlistItem {
  symbol: string;
  name: string;
  market: Market;
  price: number;
  changePct: number;
  signal: SignalType;
  score: number;
  confidence: number;
  decimals: number;
  prefix: string;
}

interface TerminalRightPanelProps {
  activeSymbol: string;
  onSymbolChange: (symbol: string) => void;
  watchlist: WatchlistItem[];
  activeAnalysis?: {
    symbol: string;
    name: string;
    market: Market;
    price: number;
    changePct: number;
    decimals: number;
    prefix: string;
    signal: SignalType;
    score: number;
    confidence: number;
    plan: {
      direction: "long" | "short";
      entry: number;
      stopLoss: number;
      takeProfit1: number;
      takeProfit2: number;
    };
    dataMode: "live" | "delayed" | "demo";
    generatedAt: number;
  };
  isAuthenticated: boolean;
  onAskAI: () => void;
}

const MARKET_COLORS: Record<Market, string> = {
  forex: "text-blue-400",
  crypto: "text-mint",
  stocks: "text-violet",
};

const MARKET_LABELS: Record<Market, string> = {
  forex: "FX",
  crypto: "CRYPTO",
  stocks: "STOCKS",
};

type MarketFilter = "all" | "crypto" | "forex" | "stocks";

export function TerminalRightPanel({
  activeSymbol,
  onSymbolChange,
  watchlist,
  activeAnalysis,
  isAuthenticated,
  onAskAI,
}: TerminalRightPanelProps) {
  const [activeTab, setActiveTab] = useState<"watchlist" | "detail">("watchlist");
  const [rightRailActive, setRightRailActive] = useState<"watchlist" | "analyst" | "alerts" | "saved" | "settings">("watchlist");
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("all");

  // Filter watchlist by market
  const filteredWatchlist = watchlist.filter((item) => {
    if (marketFilter === "all") return true;
    return item.market === marketFilter;
  });

  const MARKET_FILTERS: { id: MarketFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "crypto", label: "Crypto" },
    { id: "forex", label: "FX" },
    { id: "stocks", label: "Stocks" },
  ];

  return (
    <aside className="w-[300px] shrink-0 border-l border-white/10 bg-[#07090B] flex flex-col overflow-hidden" aria-label="Watchlist and instrument detail">
      {/* Top tab bar for right panel */}
      <div className="flex flex-col gap-2 border-b border-white/10 px-3 py-2 bg-[#050807]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1" role="tablist" aria-label="Right panel main tabs">
            {["watchlist", "detail"].map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab as "watchlist" | "detail")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] transition-colors",
                  activeTab === tab ? "bg-mint/15 text-mint" : "text-muted hover:text-fg hover:bg-white/[0.04]",
                )}
              >
                {tab === "watchlist" ? "Watchlist" : "Detail"}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <BlackVantLogo variant="mark" size={20} />
          </div>
        </div>

        {/* Market filter tabs */}
        <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Market filter">
          {MARKET_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={marketFilter === filter.id}
              onClick={() => setMarketFilter(filter.id)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors whitespace-nowrap",
                marketFilter === filter.id
                  ? "bg-mint/15 text-mint border-mint/30"
                  : "border-line bg-ink/80 text-muted hover:text-fg hover:border-mint/30 hover:bg-white/[0.03]",
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main panel content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Watchlist panel */}
        <div
          role="tabpanel"
          aria-label="Watchlist"
          hidden={activeTab !== "watchlist"}
          className={cn("flex-1 flex flex-col overflow-hidden", activeTab !== "watchlist" && "hidden")}
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
            <h3 className="font-display text-sm font-bold tracking-tight text-white">Watchlist</h3>
            <span className="text-[10px] font-medium text-faint">{filteredWatchlist.length} symbols</span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto" role="list" aria-label="Watchlist items">
            {filteredWatchlist.map((item) => {
              const isActive = item.symbol === activeSymbol;
              const up = item.changePct >= 0;
              return (
                <button
                  key={item.symbol}
                  type="button"
                  role="listitem"
                  aria-current={isActive ? "true" : "false"}
                  onClick={() => onSymbolChange(item.symbol)}
                  className={cn(
                    "w-full flex items-center gap-2 px-3 py-2 text-left transition-colors relative",
                    isActive
                      ? "bg-mint/[0.06] text-fg before:absolute before:left-0 before:top-0 before:bottom-0 before:w-[2px] before:bg-mint before:rounded-r"
                      : "hover:bg-white/[0.03]",
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-fg truncate">{item.symbol}</span>
                      <span className={cn("text-[10px] font-semibold uppercase tracking-[0.1em]", MARKET_COLORS[item.market])}>
                        {MARKET_LABELS[item.market]}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted truncate">{item.name}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-right font-mono tabular-nums">
                    <span className={cn("num font-semibold text-[13px]", up ? "text-mint" : "text-bear")}>
                      {formatPrice(item.price, item.decimals, item.prefix)}
                    </span>
                    <span className={cn("num text-[11px] font-medium", up ? "text-mint" : "text-bear")}>
                      {formatPct(item.changePct)}
                    </span>
                    <SignalBadge signal={item.signal} size="sm" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Detail panel */}
        <div
          role="tabpanel"
          aria-label="Instrument detail"
          hidden={activeTab !== "detail"}
          className={cn("flex-1 flex flex-col overflow-hidden", activeTab !== "detail" && "hidden")}
        >
          {activeAnalysis ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl border border-mint/20 bg-mint/[0.07] font-display text-xs font-bold text-mint">
                    {activeAnalysis.symbol.slice(0, 2)}
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-white">{activeAnalysis.symbol}</p>
                    <p className="text-[10px] text-muted">{activeAnalysis.name}</p>
                  </div>
                </div>
                <DataModeBadge mode={activeAnalysis.dataMode} compact />
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {/* Price & Signal */}
                <div className="rounded-xl border border-line bg-white/[0.02] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="label">Current Price</p>
                      <p className="num mt-1 text-2xl font-semibold text-white">
                        {formatPrice(activeAnalysis.price, activeAnalysis.decimals, activeAnalysis.prefix)}
                      </p>
                      <p className={cn("num mt-1 text-sm font-semibold", activeAnalysis.changePct >= 0 ? "text-mint" : "text-bear")}>
                        {activeAnalysis.changePct >= 0 ? "▲" : "▼"} {formatPct(activeAnalysis.changePct)}
                      </p>
                    </div>
                    <SignalBadge signal={activeAnalysis.signal} size="lg" />
                  </div>
                  <div className="mt-4">
                    <p className="label">AI Score</p>
                    <div className="mt-1 flex items-center gap-3">
                      <span className={cn("num font-display text-3xl font-bold", activeAnalysis.score >= 0 ? "text-mint" : "text-bear")}>
                        {activeAnalysis.score > 0 ? "+" : ""}{activeAnalysis.score}/100
                      </span>
                      <span className="text-sm text-muted">{activeAnalysis.confidence}% confidence</span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-mint-2 to-mint"
                        style={{ width: `${activeAnalysis.confidence}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Trade Plan */}
                <div className="rounded-xl border border-line bg-white/[0.02] p-4">
                  <div className="flex items-center justify-between">
                    <p className="label">Illustrative {activeAnalysis.plan.direction}-bias plan</p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {[
                      { label: "Entry", value: activeAnalysis.plan.entry, tone: "text-fg" },
                      { label: "Stop Loss", value: activeAnalysis.plan.stopLoss, tone: "text-bear" },
                      { label: "Target 1", value: activeAnalysis.plan.takeProfit1, tone: "text-mint" },
                      { label: "Target 2", value: activeAnalysis.plan.takeProfit2, tone: "text-mint" },
                    ].map((c) => (
                      <div key={c.label} className="rounded-lg border border-line bg-white/[0.02] px-3 py-2">
                        <p className="text-[10px] tracking-wider text-faint uppercase">{c.label}</p>
                        <p className={cn("num mt-0.5 text-sm font-semibold", c.tone)}>
                          {formatPrice(c.value, activeAnalysis.decimals, activeAnalysis.prefix)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Explainability */}
                <div className="mt-4">
                  <TerminalExplainability analysis={activeAnalysis as Analysis} />
                </div>

                {/* Ask AI Analyst */}
                <button
                  type="button"
                  onClick={onAskAI}
                  disabled={!isAuthenticated}
                  className={cn(
                    "flex w-full items-center justify-center gap-2 rounded-xl border bg-mint/10 px-4 py-3 text-sm font-semibold text-mint transition hover:bg-mint/20 disabled:opacity-50 disabled:cursor-not-allowed",
                  )}
                >
                  <IconBolt className="h-4 w-4" />
                  Ask AI Analyst
                </button>
                {!isAuthenticated && (
                  <p className="text-center text-[11px] text-faint">
                    Sign in to use BVsmart Analysis (5 BVcredit per message)
                  </p>
                )}

                <p className="text-[10px] text-faint text-center">
                  Generated{" "}
                  {new Date(activeAnalysis.generatedAt).toLocaleTimeString("en-GB", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "UTC",
                  })} UTC
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1 grid place-items-center text-muted">
              Select a symbol from the watchlist
            </div>
          )}
        </div>
      </div>

      {/* Far right rail - icon only */}
      <div className="w-11 shrink-0 border-l border-white/10 bg-[#050807] flex flex-col items-center justify-between py-2">
        <nav className="flex flex-col gap-1" role="tablist" aria-label="Right panel secondary tabs">
          {[
            { id: "analyst", label: "AI Analyst", icon: IconBolt },
            { id: "alerts", label: "Alerts", icon: IconFilter },
            { id: "saved", label: "Saved", icon: IconBookmark },
            { id: "settings", label: "Settings", icon: IconSettings },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = rightRailActive === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={tab.label}
                onClick={() => setRightRailActive(tab.id as typeof rightRailActive)}
                className={cn(
                  "relative grid h-10 w-10 place-items-center rounded-xl transition-colors",
                  isActive
                    ? "bg-mint/15 text-mint"
                    : "text-muted hover:text-fg hover:bg-white/[0.04]",
                )}
              >
                <Icon className="h-5 w-5" />
                {isActive && <span className="absolute -left-2 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-mint" />}
              </button>
            );
          })}
        </nav>
        <div className="flex items-center gap-1 px-1 py-2">
          <BlackVantLogo variant="mark" size={20} />
        </div>
      </div>
    </aside>
  );
}