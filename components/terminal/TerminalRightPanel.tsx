"use client";

import { useEffect, useState, useActionState } from "react";
import Link from "next/link";
import { cn, formatPct, formatPrice } from "@/lib/format";
import type { Market, SignalType, AnalysisResponse } from "@/lib/types";
import { isAnalysisPreview } from "@/lib/types";
import { SignalBadge } from "@/components/SignalBadge";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { AiChat } from "@/components/AiChat";
import { FormAlert } from "@/components/auth/AuthShell";
import { TerminalRadar } from "./TerminalRadar";
import { IconChart, IconBolt, IconChat, IconSparkles } from "@/components/Icons";
import { unlockTerminalAnalysisAction, type UnlockState } from "@/lib/members/actions";
import { getUnlockedSymbols } from "@/lib/monetization";
import { createClient } from "@supabase/supabase-js";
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
  /** Gated engine output for the active symbol + timeframe (from /api/member/analyze):
   *  full Analysis with an active unlock entitlement, otherwise a locked preview. */
  activeAnalysis?: AnalysisResponse;
  /** True while the engine output for the active symbol is loading. */
  analysisLoading?: boolean;
  /** Error message when the engine output could not be loaded. */
  analysisError?: string | null;
  isAuthenticated: boolean;
  /** BVsmart Analysis Wallet balance (BVcredit) — gates the PAYG AI Chat tab. */
  analysisCredits?: number;
  /** Set of unlocked symbol scope_keys for this user. */
  unlockedSymbols?: Set<string>;
  /** Called after a successful unlock so the workspace refetches full data. */
  onUnlocked?: () => void;
}

/** PAYG price of one BVsmart AI Analyst message (feature_pricing.ai_analyst_message). */
const AI_MESSAGE_COST = 5;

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

// News & Calendar tabs are hidden until a real news feed exists — no
// "Coming soon" placeholders in the main terminal UI.
type RightPanelTab = "ai-analysis" | "radar" | "ai-chat" | "watchlist";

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

export function TerminalRightPanel({
  activeSymbol,
  onSymbolChange,
  watchlist,
  activeAnalysis,
  analysisLoading = false,
  analysisError = null,
  isAuthenticated,
  analysisCredits = 0,
  unlockedSymbols,
  onUnlocked,
}: TerminalRightPanelProps) {
  const [activeTab, setActiveTab] = useState<RightPanelTab>("ai-analysis");
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("all");
  const [unlockId, setUnlockId] = useState("");
  const [unlockState, unlockAction, unlockPending] = useActionState<UnlockState, FormData>(
    unlockTerminalAnalysisAction,
    {},
  );

  // Per-attempt unlock nonce: a retried click never double-charges (the RPC
  // is idempotent per unlockId); a fresh nonce is issued after success.
  useEffect(() => {
    setUnlockId(crypto.randomUUID());
  }, []);
  useEffect(() => {
    if (unlockState.unlocked) {
      onUnlocked?.();
      setUnlockId(crypto.randomUUID());
    }
  }, [unlockState, onUnlocked]);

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

  // Compact labels keep all four tabs fully visible in the 320/350px panel
  // (no clipped "Watchli"); the full name stays available via the tooltip.
  const TABS: { id: RightPanelTab; label: string; full: string; icon: typeof IconChart }[] = [
    { id: "ai-analysis", label: "Analysis", full: "AI Analysis", icon: IconChart },
    { id: "radar", label: "Radar", full: "Market Radar", icon: IconBolt },
    { id: "ai-chat", label: "AI Chat", full: "BVsmart AI Chat", icon: IconChat },
    { id: "watchlist", label: "Watch", full: "Watchlist", icon: IconChart },
  ];

  const a = activeAnalysis;
  const preview = a && isAnalysisPreview(a) ? a : null;
  const full = a && !isAnalysisPreview(a) ? a : null;
  const dir = full ? signalDirection(full.signal) : "neutral";
  const dirLabel = full ? signalStatus(full.signal) : "NEUTRAL";
  const scoreColor = (full?.score ?? 0) >= 0 ? "text-mint" : (full?.score ?? 0) < 0 ? "text-bear" : "text-muted";
  const sentimentLabel = dir === "bullish" ? "Bullish" : dir === "bearish" ? "Bearish" : "Neutral";
  const unlockCost = preview?.unlockCost ?? 5;
  const locked = a && isAnalysisPreview(a);

  // Prediction history reflects the engine signal actually generated for the
  // active symbol — no synthetic rows.
  const predictionHistory: PredictionRow[] = full
    ? [
        {
          created: new Date(full.generatedAt).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
          }),
          asset: full.symbol,
          direction: full.score > 0 ? "BUY" : full.score < 0 ? "SELL" : "NEUTRAL",
          entryPrice: formatPrice(full.price, full.decimals, full.prefix),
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
                title={tab.full}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative flex items-center gap-1 px-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap",
                  isActive
                    ? "bg-gold/15 text-gold border-b-2 border-gold"
                    : "text-muted hover:text-fg hover:bg-white/[0.04]",
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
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
              {full && (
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

            {preview ? (
              /* Locked preview — symbol + price kept; score / confidence /
                 sentiment ghosted; first 3 explainability factors blurred. */
              <div className="px-3 space-y-4">
                {/* Symbol + price card (always visible preview hook) */}
                <div className="rounded-xl border border-line bg-white/[0.02] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-fg">{preview.symbol}</span>
                    <span className="rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gold">
                      Preview — unlock with BVcredit
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                    <span className="text-fg">{formatPrice(preview.price, preview.decimals, preview.prefix)}</span>
                    <span className={cn("font-semibold", preview.changePct >= 0 ? "text-bull" : "text-bear")}>
                      24h {formatPct(preview.changePct)}
                    </span>
                  </div>
                </div>

                {/* Locked AI readout — score / confidence / sentiment ghosted */}
                <section className="rounded-xl border border-line bg-white/[0.02] p-4" aria-label="AI readout (locked)">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <p className="label">AI readout</p>
                      <p className="text-[10px] text-faint">Score · confidence · sentiment</p>
                    </div>
                    <span className="text-[9px] font-semibold border border-white/10 bg-white/5 rounded px-1.5 py-0.5">
                      Locked
                    </span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted">Score</span>
                      <span className="num font-semibold text-fg/40 select-none blur-sm" aria-hidden="true">
                        — / 100
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden blur-sm opacity-50">
                      <div className="h-full bg-gold/40 w-1/2" />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted">Confidence</span>
                      <span className="num font-semibold text-fg/40 select-none blur-sm" aria-hidden="true">
                        — %
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden blur-sm opacity-50">
                      <div className="h-full bg-mint/40 w-1/2" />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted">Sentiment</span>
                      <span
                        className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-fg/50 select-none blur-sm"
                        aria-hidden="true"
                      >
                        🔒
                      </span>
                    </div>
                  </div>
                </section>

                {/* Locked explainability — first 3 of 7 factors blurred */}
                <section className="rounded-xl border border-line bg-white/[0.02] p-4" aria-label="Explainability (locked)">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <p className="label">Explainability — 7 factors</p>
                      <p className="text-[10px] text-faint">Factors 1–3 locked</p>
                    </div>
                    <span className="text-[9px] font-semibold border border-white/10 bg-white/5 rounded px-1.5 py-0.5">
                      Locked
                    </span>
                  </div>
                  <ul className="divide-y divide-white/[0.03]">
                    {[1, 2, 3].map((n) => (
                      <li key={n} className="flex items-center justify-between gap-2 py-2.5">
                        <span className="text-xs font-semibold text-fg/40 select-none blur-sm" aria-hidden="true">
                          Factor {n}
                        </span>
                        <span className="text-[10px] text-muted/40 select-none blur-sm" aria-hidden="true">
                          — ••• •••
                        </span>
                        <span className="text-[9px] font-semibold border border-white/10 bg-white/5 rounded px-1.5 py-0.5">
                          Locked
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-[10px] text-faint">
                    Unlock to see all 7 weighted factors behind the signal.
                  </p>
                </section>

                {/* Single main CTA — one per auth / balance state */}
                {!isAuthenticated ? (
                  <div className="space-y-2">
                    <Link
                      href="/login?next=/terminal"
                      className="btn btn-primary inline-flex w-full items-center justify-center !h-10 !py-0 text-xs font-semibold"
                    >
                      Sign in to unlock AI Analysis
                    </Link>
                    <p className="px-1 text-[10px] leading-relaxed text-faint">
                      Members unlock per symbol with BVcredit from the BVsmart Analysis Wallet.
                    </p>
                  </div>
                ) : analysisCredits >= unlockCost ? (
                  <form action={unlockAction} className="space-y-2">
                    <input type="hidden" name="symbol" value={activeSymbol} />
                    <input type="hidden" name="unlockId" value={unlockId} />
                    <button
                      type="submit"
                      disabled={unlockPending}
                      className="btn btn-primary inline-flex w-full items-center justify-center !h-10 !py-0 text-xs font-semibold disabled:opacity-60"
                    >
                      {unlockPending ? "Unlocking…" : `Unlock AI Analysis (${unlockCost} BVcredit)`}
                    </button>
                    <FormAlert error={unlockState.error} message={unlockState.message} />
                    {unlockState.cta && unlockState.error && (
                      <Link
                        href={unlockState.cta.href}
                        className="btn btn-ghost inline-flex w-full items-center justify-center !h-9 !py-0 text-[11px] font-semibold"
                      >
                        {unlockState.cta.label} →
                      </Link>
                    )}
                    <p className="px-1 text-[10px] leading-relaxed text-faint">
                      Analysis Wallet balance: {analysisCredits} BVcredit · charged once per symbol per 24h.
                    </p>
                  </form>
                ) : (
                  <div className="space-y-2">
                    <p className="px-1 text-[11px] leading-relaxed text-muted">
                      Your BVsmart Analysis wallet holds{" "}
                      <span className="font-semibold text-fg">{analysisCredits} BVcredit</span> — unlocking AI
                      Analysis costs {unlockCost}.
                    </p>
                    <Link
                      href="/members/wallet"
                      className="btn btn-primary inline-flex w-full items-center justify-center !h-10 !py-0 text-xs font-semibold"
                    >
                      Transfer to Analysis Wallet
                    </Link>
                  </div>
                )}
              </div>
            ) : full ? (
              <>
                {/* Confidence */}
                <div className="px-3 pb-2 mb-3">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-muted">Confidence</span>
                    <span className="num font-semibold text-fg">{full.confidence}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div className="h-full bg-gold" style={{ width: `${full.confidence}%` }} />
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
                      {full.score > 0 ? "+" : full.score < 0 ? "-" : ""}{full.score}
                    </span>
                  </div>
                </div>

                {/* Summary */}
                <div className="px-3 mb-4">
                  <p className="label">Summary</p>
                  <p className="text-xs leading-relaxed text-muted">{full.summary}</p>
                  {/* Make the reference candle explicit: the engine summary
                      describes the session candle, while the topbar shows the
                      24h quote-feed move — label both so they never look
                      contradictory. */}
                  {full.candles.length >= 2 &&
                    (() => {
                      const last = full.candles[full.candles.length - 1];
                      const prev = full.candles[full.candles.length - 2];
                      if (prev.close <= 0) return null;
                      const sessionChg = ((last.close - prev.close) / prev.close) * 100;
                      return (
                        <p className="mt-1.5 text-[10px] text-faint">
                          {full.timeframe} session candle:{" "}
                          <span className={cn("num font-semibold", sessionChg >= 0 ? "text-bull" : "text-bear")}>
                            {formatPct(sessionChg)}
                          </span>
                          <span className="px-1 text-line">·</span>
                          close <span className="num text-muted">{formatPrice(last.close, full.decimals, full.prefix)}</span>
                        </p>
                      );
                    })()}
                </div>

                {/* 7-factor engine explainability for the active symbol */}
                <TerminalExplainability analysis={full} />

                {/* Prediction History */}
                <div className="px-3 mb-4 mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="label">Prediction History</span>
                    <span className="text-[10px] text-muted">
                      {predictionHistory.length} {predictionHistory.length === 1 ? "signal" : "signals"}
                    </span>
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
                      {!isAuthenticated || !unlockedSymbols?.has(item.symbol) ? (
                        <span className="rounded-full border border-white/[0.08] bg-white/[0.02] px-1 py-0.5 text-[9px] text-faint">
                          Locked
                        </span>
                      ) : (
                        <SignalBadge signal={item.signal} size="sm" />
                      )}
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

        {/* Radar — market breadth, top movers and strong signals from the
            same 1D engine data (GET /api/member/analyze across all
            instruments). The endpoint itself enforces the BVcredit gate and
            returns a locked payload for members below the threshold; the
            component renders a preview card in that case. */}
        {activeTab === "radar" && (
          <TerminalRadar
            activeSymbol={activeSymbol}
            onSymbolChange={onSymbolChange}
            isAuthenticated={isAuthenticated}
          />
        )}

        {/* AI Chat — BVsmart AI Analyst PAYG flow (POST /api/ai, feature
            ai_analyst_message: 5 BVcredit debited from the Analysis wallet
            before the call, refunded idempotently on failure). */}
        {activeTab === "ai-chat" &&
          (!isAuthenticated ? (
            <div className="px-3 py-8 text-center">
              <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl border border-gold/20 bg-gold/10">
                <IconSparkles className="h-5 w-5 text-gold" />
              </span>
              <p className="mt-3 text-xs font-semibold text-fg">BVsmart AI Analyst</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Members-only, pay-as-you-go: {AI_MESSAGE_COST} BVcredit per message from your BVsmart Analysis wallet.
              </p>
              <Link
                href="/login?next=/terminal"
                className="btn btn-primary mt-4 inline-flex !h-9 !px-4 !py-0 text-xs font-semibold"
              >
                Sign in
              </Link>
            </div>
          ) : analysisCredits < AI_MESSAGE_COST ? (
            <div className="px-3 py-8 text-center">
              <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl border border-gold/20 bg-gold/10">
                <IconSparkles className="h-5 w-5 text-gold" />
              </span>
              <p className="mt-3 text-xs font-semibold text-fg">Top up your Analysis wallet</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Your BVsmart Analysis wallet holds{" "}
                <span className="font-semibold text-fg">{analysisCredits} BVcredit</span> — each AI message costs{" "}
                {AI_MESSAGE_COST}.
              </p>
              <Link
                href="/members/wallet"
                className="btn btn-primary mt-4 inline-flex !h-9 !px-4 !py-0 text-xs font-semibold"
              >
                Transfer BVcredit to Analysis Wallet
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-line bg-white/[0.02] px-3 py-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                  BVsmart Analysis Wallet
                </span>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-mint">{analysisCredits} BVC</span>
              </div>
              <p className="mb-2 px-1 text-[10px] leading-relaxed text-faint">
                {AI_MESSAGE_COST} BVcredit per message · refunded automatically if the AI call fails.
              </p>
              <AiChat />
            </>
          ))}
      </div>
    </aside>
  );
}