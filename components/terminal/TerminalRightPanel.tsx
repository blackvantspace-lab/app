"use client";

import { useState } from "react";
import Link from "next/link";
import { cn, formatPct, formatPrice } from "@/lib/format";
import type { Market, SignalType, Analysis } from "@/lib/types";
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
  IconChat,
  IconSearch,
  IconCalendar,
  IconNews,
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

interface PredictionRow {
  created: string;
  asset: string;
  direction: "BUY" | "SELL" | "NEUTRAL";
  entryPrice: string;
}

interface TerminalRightPanelProps {
  activeSymbol: string;
  onSymbolChange: (symbol: string) => void;
  watchlist: WatchlistItem[];
  /** Full 7-factor engine output for the active symbol + timeframe (from /api/analyze). */
  activeAnalysis?: Analysis;
  /** True while the engine output for the active symbol is loading. */
  analysisLoading?: boolean;
  /** Error message when the engine output could not be loaded. */
  analysisError?: string | null;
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

type RightPanelTab = "ai-analysis" | "radar" | "ai-chat" | "news" | "calendar" | "watchlist";

function signalDirection(signal: SignalType): "bullish" | "bearish" | "neutral" {
  if (signal === "STRONG_BUY" || signal === "BUY") return "bullish";
  if (signal === "STRONG_SELL" || signal === "SELL") return "bearish";
  return "neutral";
}

function signalStatus(signal: SignalType): "BULLISH" | "BEARISH" | "NEUTRAL" {
  if (signal === "STRONG_BUY" || signal === "BUY") return "BULLISH";
  if (signal === "STRONG_SELL" || signal === "SELL") return "BEARISH";
  return "NEUTRAL";
}

function formatNumber(value: number, decimals = 2): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function ComingSoonTab({ label }: { label: string }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-10">
      <div className="flex flex-col items-center gap-2">
        <div className="w-10 h-10 rounded-lg border border-line bg-white/[0.02] flex items-center justify-center">
          <div className="h-5 w-5 rounded-full border-white/[0.10]" />
        </div>
        <p className="text-xs font-semibold text-muted uppercase tracking-wide">{label}</p>
        <p className="text-[10px] text-faint">Coming soon</p>
      </div>
    </div>
  );
}

export function TerminalRightPanel({
  activeSymbol,
  onSymbolChange,
  watchlist,
  activeAnalysis,
  analysisLoading = false,
  analysisError = null,
  isAuthenticated,
  onAskAI,
}: TerminalRightPanelProps) {
  const [activeTab, setActiveTab] = useState<RightPanelTab>("ai-analysis");
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("all");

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

  const TABS: { id: RightPanelTab; label: string; icon: typeof IconChart }[] = [
    { id: "ai-analysis", label: "AI Analysis", icon: IconChart },
    { id: "radar", label: "Radar", icon: IconChart },
    { id: "ai-chat", label: "AI Chat", icon: IconChat },
    { id: "news", label: "News", icon: IconNews },
    { id: "calendar", label: "Calendar", icon: IconCalendar },
    { id: "watchlist", label: "Watchlist", icon: IconChart },
  ];

  const a = activeAnalysis;
  const dir = a ? signalDirection(a.signal) : "neutral";
  const dirLabel = a ? signalStatus(a.signal) : "NEUTRAL";
  const scoreColor = (a?.score ?? 0) >= 0 ? "text-mint" : (a?.score ?? 0) < 0 ? "text-bear" : "text-muted";
  const sentimentLabel = dir === "bullish" ? "Bullish" : dir === "bearish" ? "Bearish" : "Neutral";

  // Prediction history reflects the engine signal actually generated for the
  // active symbol — no synthetic rows.
  const predictionHistory: PredictionRow[] = a
    ? [
        {
          created: new Date(a.generatedAt).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
          }),
          asset: a.symbol,
          direction: a.score > 0 ? "BUY" : a.score < 0 ? "SELL" : "NEUTRAL",
          entryPrice: formatPrice(a.price, a.decimals, a.prefix),
        },
      ]
    : [];

  return (
    <aside className="flex h-full w-[320px] max-w-full min-h-0 shrink-0 flex-col overflow-hidden border-l border-white/10 bg-[#07090B] xl:w-[350px]" aria-label="Watchlist and instrument detail">
      {/* Top tab bar */}
      <div className="flex shrink-0 flex-col gap-1 border-b border-white/10 px-3 py-2 bg-[#050807]">
        <div className="flex gap-0.5 overflow-x-auto" role="tablist" aria-label="Right panel tabs">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap",
                  isActive
                    ? "bg-gold/15 text-gold border-b-2 border-gold"
                    : "text-muted hover:text-fg hover:bg-white/[0.04]",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main panel content - scrollable */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {/* AI Analysis */}
        {activeTab === "ai-analysis" && (
          <>
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-3 py-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-xl border border-gold/20 bg-gold/10">
                  <BlackVantLogo variant="mark" size={20} />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-fg uppercase tracking-wide">BlackVant AI</p>
                </div>
              </div>
              {a && (
                <span
                  className={cn(
                    "text-[10px] font-bold uppercase px-2 py-0.5 rounded-full",
                    dirLabel === "BULLISH"
                      ? "bg-mint/20 text-mint border border-mint/40"
                      : dirLabel === "BEARISH"
                        ? "bg-bear/20 text-bear border border-bear/40"
                        : "bg-white/10 text-muted border border-white/10",
                  )}
                >
                  {dirLabel}
                </span>
              )}
            </div>

            {a ? (
              <>
                {/* Confidence */}
                <div className="px-3 pb-2 mb-3">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-muted">Confidence</span>
                    <span className="num font-semibold text-fg">{a.confidence}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div className="h-full bg-gold" style={{ width: `${a.confidence}%` }} />
                  </div>
                </div>

                {/* Sentiment + Score */}
                <div className="px-3 mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted">Sentiment</span>
                    <span className={cn("text-xs font-semibold", dir === "bullish" ? "text-mint" : dir === "bearish" ? "text-bear" : "text-muted")}>
                      {sentimentLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted">Score</span>
                    <span className={cn("num font-semibold text-xs", scoreColor)}>
                      {a.score > 0 ? "+" : a.score < 0 ? "-" : ""}{a.score}
                    </span>
                  </div>
                </div>

                {/* Summary */}
                <div className="px-3 mb-4">
                  <p className="label">Summary</p>
                  <p className="text-xs leading-relaxed text-muted">{a.summary}</p>
                </div>

                {/* 7-factor engine explainability for the active symbol */}
                <TerminalExplainability analysis={a} />

                {/* Prediction History */}
                <div className="px-3 mb-4 mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="label">Prediction History</span>
                    <span className="text-[10px] text-muted">{predictionHistory.length} signals</span>
                  </div>
                  {predictionHistory.length > 0 ? (
                    <div className="rounded-lg border border-line bg-white/[0.02] overflow-hidden">
                      <table className="w-full text-[10px]">
                        <thead className="bg-panel/50">
                          <tr>
                            <th className="px-2 py-1 text-left text-faint text-[9px] uppercase">Created</th>
                            <th className="px-2 py-1 text-left text-faint text-[9px] uppercase">Asset</th>
                            <th className="px-2 py-1 text-left text-faint text-[9px] uppercase">Direction</th>
                            <th className="px-2 py-1 text-left text-faint text-[9px] uppercase">Entry Price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {predictionHistory.map((row) => (
                            <tr key={`${row.created}-${row.asset}`} className="hover:bg-white/[0.02]">
                              <td className="px-2 py-1 text-muted text-faint">{row.created}</td>
                              <td className="px-2 py-1 text-muted">{row.asset}</td>
                              <td className="px-2 py-1">
                                <span
                                  className={cn(
                                    "px-1 py-0.5 rounded text-[9px] font-semibold",
                                    row.direction === "BUY"
                                      ? "bg-mint/20 text-mint border border-mint/40"
                                      : row.direction === "SELL"
                                        ? "bg-bear/20 text-bear border border-bear/40"
                                        : "bg-white/10 text-muted border border-white/10",
                                  )}
                                >
                                  {row.direction}
                                </span>
                              </td>
                              <td className="px-2 py-1 num text-muted text-[9px] tabular-nums">{row.entryPrice}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-4">
                      <p className="text-[10px] text-faint">No prediction history yet.</p>
                      <p className="text-[10px] text-faint">Signals will appear here as they are generated.</p>
                    </div>
                  )}
                </div>
              </>
            ) : analysisLoading ? (
              /* Loading state — engine output for the active symbol is in flight */
              <div className="px-3 space-y-3 animate-pulse" role="status" aria-label={`Loading AI analysis for ${activeSymbol}`}>
                <div className="h-3 w-1/3 bg-white/[0.06] rounded" />
                <div className="h-1.5 w-full bg-white/[0.06] rounded" />
                <div className="h-3 w-2/3 bg-white/[0.06] rounded" />
                <div className="h-3 w-1/2 bg-white/[0.06] rounded" />
                <div className="h-20 w-full bg-white/[0.04] rounded" />
                <p className="text-[10px] text-faint">Loading 7-factor analysis for {activeSymbol}…</p>
              </div>
            ) : (
              /* Empty state — no engine output for this symbol/timeframe */
              <div className="px-3 py-8 text-center" role="status">
                <p className="text-xs text-muted">
                  {analysisError ?? `No analysis available for ${activeSymbol} yet.`}
                </p>
                {!analysisError && (
                  <p className="mt-1.5 text-[10px] text-faint">Select another symbol or timeframe to generate a signal.</p>
                )}
              </div>
            )}
          </>
        )}

        {/* Watchlist */}
        {activeTab === "watchlist" && (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5">
              <div className="flex items-center gap-1">
                <span className="font-display text-sm font-bold tracking-tight text-white">Watchlist</span>
                <span className="text-[10px] font-medium text-faint">{filteredWatchlist.length} symbols</span>
              </div>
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
              {filteredWatchlist.length === 0 && (
                <div className="flex-1 flex flex-col items-center justify-center py-4">
                  <p className="text-[10px] text-faint">No symbols match this filter.</p>
                </div>
              )}
            </div>
          </>
        )}

        {/* Coming soon tabs */}
        {activeTab === "radar" && <ComingSoonTab label="Radar" />}
        {activeTab === "ai-chat" && <ComingSoonTab label="AI Chat" />}
        {activeTab === "news" && <ComingSoonTab label="News" />}
        {activeTab === "calendar" && <ComingSoonTab label="Calendar" />}
      </div>
    </aside>
  );
}