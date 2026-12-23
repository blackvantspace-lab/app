"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { cn, formatCompact, formatPct, formatPrice, formatUpdatedTime } from "@/lib/format";
import { INSTRUMENTS, TIMEFRAMES, getInstrument } from "@/lib/instruments";
import type { Instrument, Market, SignalType, Timeframe, DataMode, Analysis } from "@/lib/types";

// Terminal-specific timeframes (extends base Timeframe with 15m)
type TerminalTimeframe = Timeframe | "15m";
import { TerminalToolsLeftRail } from "./TerminalToolsLeftRail";
import { TerminalRightPanel } from "./TerminalRightPanel";
import { TerminalChart } from "./TerminalChart";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { SignalBadge } from "@/components/SignalBadge";
import { DataModeBadge } from "@/components/DataModeBadge";
import {
  IconSearch,
  IconChart,
  IconLayers,
  IconBell,
  IconRefreshCw,
  IconMaximize,
  IconMenu,
  IconX,
} from "@/components/Icons";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";

const TerminalAiSignalCard = dynamic(
  () => import("@/components/terminal/TerminalAiSignalCard").then((m) => m.TerminalAiSignalCard),
  {
    ssr: false,
    loading: () => (
      <div className="card p-4 sm:p-5 animate-pulse space-y-3">
        <div className="h-4 w-1/3 bg-white/[0.04] rounded" />
        <div className="h-8 w-1/4 bg-white/[0.04] rounded" />
        <div className="h-3 w-full bg-white/[0.04] rounded" />
        <div className="h-3 w-2/3 bg-white/[0.04] rounded" />
      </div>
    ),
  }
);

const TerminalExplainability = dynamic(
  () => import("@/components/terminal/TerminalExplainability").then((m) => m.TerminalExplainability),
  {
    ssr: false,
    loading: () => <div className="card p-4 sm:p-5 animate-pulse space-y-3"><div className="h-4 w-1/3 bg-white/[0.04] rounded" /><div className="h-3 w-full bg-white/[0.04] rounded" /><div className="h-3 w-2/3 bg-white/[0.04] rounded" /></div>,
  }
);

const TerminalIndicatorDashboard = dynamic(
  () => import("@/components/terminal/TerminalIndicatorDashboard").then((m) => m.TerminalIndicatorDashboard),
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

interface TerminalWorkspaceProps {
  isAuthenticated: boolean;
  name: string;
  email: string;
  credits: number;
  isAdmin: boolean;
  initialDataMode?: DataMode;
}

export function TerminalWorkspace({
  isAuthenticated,
  name,
  email,
  credits,
  isAdmin,
  initialDataMode,
}: TerminalWorkspaceProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [symbol, setSymbol] = useState("BTCUSD");
  const [timeframe, setTimeframe] = useState<TerminalTimeframe>("1D");
  const [chartType, setChartType] = useState<"candles" | "line">("candles");
  const [showEma200, setShowEma200] = useState(false);
  const [dataMode, setDataMode] = useState<DataMode | null>(initialDataMode ?? null);
  const [updatedAt, setUpdatedAt] = useState<number | undefined>(undefined);
  const [activeTool, setActiveTool] = useState("cursor");
  const [indicatorsOpen, setIndicatorsOpen] = useState(false);
  const [showFullscreen, setShowFullscreen] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [aiAnalystOpen, setAiAnalystOpen] = useState(false);
  const [analysisTab, setAnalysisTab] = useState<"explain" | "indicators">("explain");

  const headerRef = useRef<HTMLElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const reqId = useRef(0);

  // Build watchlist from live quotes
  const watchlistQuotes = useMemo<Instrument[]>(() => INSTRUMENTS, []);
  const { quotes: liveQuotes } = useLiveQuotes(
    useMemo(
      () =>
        watchlistQuotes.map((inst) => {
          const prevClose = inst.base / (1 + (inst.volatility * 0.5 - inst.trend)) || inst.base;
          return {
            symbol: inst.symbol,
            name: inst.name,
            market: inst.market,
            price: inst.base,
            prevClose,
            change: inst.base - prevClose,
            changePct: ((inst.base - prevClose) / prevClose) * 100,
            dayHigh: inst.base * (1 + inst.volatility),
            dayLow: inst.base * (1 - inst.volatility),
            volume: Math.floor(inst.liquidity / inst.base),
            decimals: inst.decimals,
            prefix: inst.prefix,
            source: "BVS Indicative Feed",
            provider: "BVS Indicative Feed",
            dataMode: inst.market === "crypto" ? ("live" as DataMode) : ("demo" as DataMode),
          };
        }),
      []
    ),
    3000
  );

  const watchlist: WatchlistItem[] = useMemo(() => {
    return liveQuotes.map((q) => {
      const inst = getInstrument(q.symbol)!;
      // Generate mock signal data for watchlist
      const signals: SignalType[] = ["STRONG_BUY", "BUY", "NEUTRAL", "SELL", "STRONG_SELL"];
      const signal = signals[Math.floor(Math.random() * signals.length)];
      return {
        symbol: q.symbol,
        name: q.name,
        market: q.market,
        price: q.price,
        changePct: q.changePct,
        signal,
        score: signal === "STRONG_BUY" ? 85 : signal === "BUY" ? 45 : signal === "NEUTRAL" ? 5 : signal === "SELL" ? -45 : -85,
        confidence: 60 + Math.floor(Math.random() * 30),
        decimals: q.decimals,
        prefix: q.prefix,
      };
    });
  }, [liveQuotes]);

  // Fetch analysis for active symbol
  useEffect(() => {
    const id = ++reqId.current;
    setLoadingAnalysis(true);
    setAnalysisError(null);

    fetch(`/api/analyze?symbol=${encodeURIComponent(symbol)}&tf=${timeframe}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return (await res.json()) as Analysis;
      })
      .then((data) => {
        if (id === reqId.current) {
          setAnalysis(data);
          setLoadingAnalysis(false);
        }
      })
      .catch(() => {
        if (id === reqId.current) {
          setAnalysisError(`Couldn't load the ${timeframe} analysis. Please try again.`);
          setLoadingAnalysis(false);
        }
      });
  }, [symbol, timeframe]);

  // Fetch quote for data mode badge
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/market/quote?symbols=${encodeURIComponent(symbol)}&hydrate=1`)
      .then(async (res) => {
        if (!res.ok) throw new Error("quote request failed");
        return (await res.json()) as {
          quote?: { dataMode?: DataMode; updatedAt?: number };
          quotes?: Array<{ dataMode?: DataMode; updatedAt?: number }>;
          dataMode?: DataMode;
          updatedAt?: number;
        };
      })
      .then((data) => {
        if (cancelled) return;
        const q = data.quote ?? data.quotes?.[0];
        setDataMode(q?.dataMode ?? data.dataMode ?? "demo");
        setUpdatedAt(q?.updatedAt ?? data.updatedAt);
      })
      .catch(() => {
        if (cancelled) return;
        setDataMode("demo");
      });
    return () => {
      cancelled = true;
    };
  }, [symbol]);

  // Close mobile drawer on outside click / escape
  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!headerRef.current?.contains(target) && !drawerRef.current?.contains(target)) {
        setDrawerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // Hide global BackToTop button on terminal route
  useEffect(() => {
    const backToTop = document.querySelector('button[aria-label="Back to top"]') as HTMLElement;
    if (backToTop) {
      backToTop.style.display = "none";
    }
    return () => {
      if (backToTop) {
        backToTop.style.display = "";
      }
    };
  }, []);

  const inst = getInstrument(symbol);
  const liveQuote = liveQuotes.find((q) => q.symbol === symbol);
  const up = (liveQuote?.changePct ?? 0) >= 0;

  const handleAskAI = () => {
    setAiAnalystOpen(true);
  };

  // Extended timeframes for trading terminal (15m, 1H, 4H, 1D)
  const TERMINAL_TIMEFRAMES: TerminalTimeframe[] = ["15m", "1H", "4H", "1D"];

  return (
    <div className="flex flex-col min-h-screen w-full max-w-full overflow-x-hidden bg-ink text-fg">
      {/* TOPBAR - TradingView/Binance style */}
      <header
        ref={headerRef}
        className="sticky top-0 z-50 h-12 border-b border-white/10 bg-[#030405] shrink-0"
        role="banner"
      >
        <div className="flex h-full w-full max-w-full min-w-0 items-center justify-between gap-2 px-3 lg:px-5">
          {/* ============================================================
              GROUP 1 (LEFT): Logo + Symbol + Timeframe + Chart Type
              ============================================================ */}
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto lg:flex-1 lg:justify-start">
            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open terminal menu"
              aria-expanded={drawerOpen}
              aria-controls="terminal-mobile-nav"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-white/[0.03] text-fg transition hover:bg-white/[0.06] hover:border-mint/30 lg:hidden"
            >
              <IconMenu className="h-5 w-5" />
            </button>

            {/* Logo - compact */}
            <Link href="/" aria-label="BlackVant home" className="shrink-0 flex items-center gap-1.5 px-1.5">
              <BlackVantLogo variant="mark" size={24} priority />
              <span className="hidden sm:inline font-display text-sm font-bold tracking-[0.18em] text-white uppercase">
                BLACKVANT
              </span>
            </Link>

            {/* Thin divider */}
            <div className="hidden lg:block w-px h-5 bg-white/10 mx-1" aria-hidden="true" />

            {/* Symbol Selector - searchable dropdown */}
            <div className="relative shrink-0 hidden sm:block">
              <label className="sr-only" htmlFor="terminal-symbol-search">Symbol</label>
              <div className="relative">
                <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none" />
                <select
                  id="terminal-symbol-search"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="h-9 w-[190px] sm:w-[230px] rounded-lg border border-line bg-ink/80 pl-10 pr-36 text-xs font-semibold text-fg outline-none focus:border-mint/50 appearance-none bg-clip-padding"
                  aria-label="Select trading symbol"
                >
                  {INSTRUMENTS.map((inst) => (
                    <option key={inst.symbol} value={inst.symbol}>{inst.symbol}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mobile symbol pills */}
            <div className="lg:hidden flex gap-1.5 overflow-x-auto pb-1 px-1.5 -mx-1.5" role="tablist" aria-label="Quick symbol switch">
              {INSTRUMENTS.slice(0, 12).map((inst) => (
                <button
                  key={inst.symbol}
                  type="button"
                  role="tab"
                  aria-selected={symbol === inst.symbol}
                  onClick={() => setSymbol(inst.symbol)}
                  className={cn(
                    "shrink-0 h-8 rounded-full border px-3 text-xs font-semibold transition-colors whitespace-nowrap",
                    symbol === inst.symbol ? "bg-mint text-ink border-mint/30" : "border-line bg-ink/80 text-muted hover:text-fg hover:border-mint/30",
                  )}
                >
                  {inst.symbol}
                </button>
              ))}
            </div>

            {/* Timeframe Pills (15m, 1H, 4H, 1D) */}
            <div className="flex gap-0.5 rounded-lg border border-line bg-ink/60 p-0.5" role="tablist" aria-label="Timeframe">
              {TERMINAL_TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  role="tab"
                  aria-selected={timeframe === tf}
                  onClick={() => setTimeframe(tf)}
                  className={cn(
                    "h-8 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap",
                    timeframe === tf ? "bg-mint text-ink shadow-[0_0_0_1px_rgba(0,229,204,0.4)]" : "text-muted hover:text-fg hover:bg-white/[0.03]",
                  )}
                >
                  {tf}
                </button>
              ))}
            </div>

            {/* Chart Type Dropdown - fixed width, no truncation */}
            <div className="relative hidden sm:block">
              <label className="sr-only" htmlFor="terminal-chart-type">Chart type</label>
              <select
                id="terminal-chart-type"
                value={chartType}
                onChange={(e) => setChartType(e.target.value as "candles" | "line")}
                className="h-9 w-[120px] rounded-lg border border-line bg-ink/80 px-3 pr-8 text-xs font-semibold text-fg outline-none focus:border-mint/50 appearance-none bg-clip-padding whitespace-nowrap"
                aria-label="Chart type"
              >
                <option value="candles">Candles ▾</option>
                <option value="line">Line ▾</option>
              </select>
            </div>
          </div>

          {/* ============================================================
              GROUP 2 (CENTER): Indicators, Alerts, Replay, Save Layout
              ============================================================ */}
          <div className="hidden lg:flex items-center gap-1.5">
            {/* Thin divider */}
            <div className="w-px h-5 bg-white/10 mx-1" aria-hidden="true" />

            {/* Indicators Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={indicatorsOpen}
                aria-label={indicatorsOpen ? "Close indicators" : "Open indicators"}
                onClick={() => setIndicatorsOpen((v) => !v)}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-ink/80 px-3 text-xs font-medium text-muted transition hover:bg-white/[0.05] hover:text-fg hover:border-mint/30"
              >
                <IconLayers className="h-4 w-4 shrink-0" />
                <span>Indicators</span>
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-muted shrink-0" fill="none" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {indicatorsOpen && (
                <div
                  className="absolute right-0 top-[calc(100%+6px)] z-50 min-w-[200px] rounded-xl border border-white/10 bg-[#0d1117]/96 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl"
                  role="menu"
                >
                  <label className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted hover:bg-white/[0.03] rounded-lg">
                    <input
                      type="checkbox"
                      checked={showEma200}
                      onChange={(e) => setShowEma200(e.target.checked)}
                      className="h-4 w-4 rounded border-line bg-ink text-mint focus:ring-mint"
                    />
                    EMA 200
                  </label>
                  <div className="my-1 h-px bg-white/[0.06]" />
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-white/[0.05] hover:text-fg"
                  >
                    <IconLayers className="h-4 w-4" />
                    Manage Indicators…
                  </button>
                </div>
              )}
            </div>

            {/* Alerts (Coming Soon) */}
            <button
              type="button"
              disabled
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-ink/80 px-3 text-xs font-medium text-muted/60 cursor-not-allowed"
              aria-label="Alerts (Coming Soon)"
            >
              <IconBell className="h-4 w-4 shrink-0" />
              <span>Alerts</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber/20 text-amber-300 font-medium">Soon</span>
            </button>

            {/* Replay (Coming Soon) */}
            <button
              type="button"
              disabled
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-ink/80 px-3 text-xs font-medium text-muted/60 cursor-not-allowed"
              aria-label="Replay (Coming Soon)"
            >
              <IconRefreshCw className="h-4 w-4 shrink-0" />
              <span>Replay</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber/20 text-amber-300 font-medium">Soon</span>
            </button>

            {/* Save Layout */}
            <button
              type="button"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-ink/80 px-3 text-xs font-medium text-muted transition hover:bg-white/[0.05] hover:text-fg hover:border-mint/30"
              aria-label="Save Layout"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <path d="M17 21v-7a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v7" />
              </svg>
              <span>Save Layout</span>
            </button>
          </div>

          {/* ============================================================
              GROUP 3 (RIGHT): Fullscreen, Status Badge, Wallet, Members/Sign in
              ============================================================ */}
          <div className="flex shrink-0 items-center gap-2 lg:justify-end">
            {/* Thin divider */}
            <div className="hidden lg:block w-px h-5 bg-white/10 mx-1" aria-hidden="true" />

            {/* Fullscreen */}
            <button
              type="button"
              onClick={() => setShowFullscreen((v) => !v)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-ink/80 text-muted transition hover:bg-white/[0.05] hover:text-fg hover:border-mint/30"
              aria-label={showFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              <IconMaximize className="h-5 w-5" />
            </button>

            {/* Global Data Status Badge */}
            <div className="hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] bg-white/[0.02]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-mint animate-pulse-dot" aria-hidden="true" />
                LIVE CRYPTO
              </span>
              <span className="text-faint">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-hidden="true" />
                INDICATIVE FX/STOCKS
              </span>
            </div>

            {/* Auth / Wallet */}
            <div className="flex items-center gap-2">
              {isAuthenticated ? (
                <>
                  {/* Wallet Chip */}
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-mint/25 bg-mint/10 px-2.5 py-1.5 text-[10px] font-semibold text-mint hidden sm:inline-flex"
                    aria-label={`Main Wallet: ${credits.toFixed(2)} BVcredit`}
                  >
                    <span>{credits.toFixed(0)} BVC</span>
                  </span>
                  {/* Single Members Button */}
                  <Link
                    href="/members"
                    className="btn btn-ghost h-9 !px-3 text-xs font-medium"
                  >
                    Members
                  </Link>
                </>
              ) : (
                <Link
                  href="/login?next=/terminal"
                  className="btn btn-primary h-9 !px-3.5 !py-0 text-xs font-medium"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      <div className={cn("fixed inset-0 z-[70] lg:hidden", !drawerOpen && "hidden")}>
        <button
          type="button"
          aria-label="Close terminal menu"
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        >
        </button>
        <aside
          ref={drawerRef}
          id="terminal-mobile-nav"
          role="dialog"
          aria-modal="true"
          aria-label="Terminal menu"
          className="absolute inset-y-0 left-0 flex h-[100dvh] w-[min(290px,88vw)] flex-col overflow-hidden border-r border-line bg-[#07090b] pb-[env(safe-area-inset-bottom)] shadow-2xl"
        >
          <div className="flex h-16 items-center justify-between gap-2 border-b border-line px-4">
            <BlackVantLogo variant="horizontal" showSubtitle={false} wordmarkClassName="text-sm" />
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close terminal menu"
              className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-white/[0.03] text-muted hover:text-fg"
            >
              <IconX className="h-5 w-5" />
            </button>
          </div>
          <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Terminal mobile navigation">
            <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">
              {isAuthenticated ? "Members Area" : "Public Workspace"}
            </p>
            {isAuthenticated ? (
              <>
                <Link href="/members" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                  Members Dashboard
                </Link>
                <Link href="/members/wallet" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                  Wallet & Transfers
                </Link>
                <Link href="/members/affiliate" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                  Affiliate
                </Link>
                <Link href="/members/settings" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                  Settings
                </Link>
                {isAdmin && (
                  <Link href="/members/admin" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                    Admin
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link href="/" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                  Home
                </Link>
                <Link href="/markets" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                  Markets
                </Link>
                <Link href="/pricing" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                  Pricing
                </Link>
                <Link href="/login?next=/terminal" onClick={() => setDrawerOpen(false)} className="mt-2 flex min-h-[44px] items-center justify-center rounded-xl bg-mint px-3 py-2.5 text-sm font-semibold text-ink">
                  Sign in
                </Link>
              </>
            )}
          </nav>
          {isAuthenticated && (
            <div className="shrink-0 border-t border-line p-4">
              <form action={async () => {}}>
                <button
                  type="submit"
                  className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted transition hover:bg-bear/[0.08] hover:text-[#ff9aaa]"
                >
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <path d="M16 17l5-5-5-5" />
                    <path d="M21 12H9" />
                  </svg>
                  Logout
                </button>
              </form>
            </div>
          )}
        </aside>
      </div>

      {/* MAIN LAYOUT - proper flex structure, no fixed positioning overlaps */}
      <main id="main-content" className="flex-1 flex min-h-0 w-full overflow-hidden">
        {/* Left Rail - Drawing Tools (in normal flex flow) */}
        <TerminalToolsLeftRail activeTool={activeTool} onToolChange={setActiveTool} />

        {/* Center Panel - Chart + Bottom Panels */}
        <section className="flex-1 min-w-0 flex flex-col bg-[#030405] overflow-hidden" role="main" aria-label="Chart workspace">
          {analysis && (
            <>
              {/* Chart Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 bg-[#050807] shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="min-w-0">
                    <p className="label truncate">Price action · {analysis.timeframe}</p>
                    <p className="mt-1 text-sm text-fg truncate">
                      {analysis.name} <span className="text-faint">· {analysis.candles.length} candles · EMA 20, 50{showEma200 ? ", 200" : ""}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {loadingAnalysis && (
                    <span className="inline-flex items-center gap-2 text-xs text-muted">
                      <span className="h-3.5 w-3.5 rounded-full border-2 border-white/20 border-t-mint animate-spin-slow" />
                      Loading {timeframe}…
                    </span>
                  )}
                  <DataModeBadge mode={analysis.dataMode} compact />
                  {analysisError && (
                    <button
                      type="button"
                      onClick={() => setAnalysisError(null)}
                      className="text-xs text-bear underline-offset-2 hover:underline"
                    >
                      Dismiss error
                    </button>
                  )}
                </div>
              </div>

              {/* Chart Area - takes remaining height */}
              <div className="flex-1 min-h-0 relative p-4 lg:p-6 overflow-hidden">
                <TerminalChart
                  candles={analysis.candles}
                  ema20={analysis.overlays.ema20}
                  ema50={analysis.overlays.ema50}
                  ema200={analysis.indicators.ema200 ? new Array(analysis.candles.length).fill(analysis.indicators.ema200) : undefined}
                  decimals={analysis.decimals}
                  prefix={analysis.prefix}
                  height={560}
                  showEma200={showEma200}
                  watermark={true}
                  priceLines={{
                    entry: analysis.plan.entry,
                    stopLoss: analysis.plan.stopLoss,
                    takeProfit1: analysis.plan.takeProfit1,
                    takeProfit2: analysis.plan.takeProfit2,
                  }}
                />
              </div>

              {/* Bottom Dock: AI Signal + Analysis Tabs (Explainability / Indicator Dashboard) */}
              <div className="border-t border-white/10 bg-[#050807] p-4 shrink-0">
                <div className="grid gap-4 lg:grid-cols-12">
                  {/* AI Signal & Risk Card */}
                  <TerminalAiSignalCard
                    analysis={analysis}
                    livePrice={liveQuote?.price ?? analysis.price}
                    className="lg:col-span-5 h-full"
                  />

                  {/* Explainability / Indicator Dashboard Tabs */}
                  <div className="lg:col-span-7 min-w-0 h-full">
                    <div className="flex h-full">
                      <div className="w-full h-full">
                        <div className="flex gap-1 rounded-lg border border-line bg-ink/60 p-1 mb-3" role="tablist" aria-label="Analysis tabs">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={analysisTab === "explain"}
                            onClick={() => setAnalysisTab("explain")}
                            className={cn(
                              "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap",
                              analysisTab === "explain" ? "bg-mint text-ink" : "text-muted hover:text-fg hover:bg-white/[0.04]",
                            )}
                          >
                            Explainability
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={analysisTab === "indicators"}
                            onClick={() => setAnalysisTab("indicators")}
                            className={cn(
                              "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap",
                              analysisTab === "indicators" ? "bg-mint text-ink" : "text-muted hover:text-fg hover:bg-white/[0.04]",
                            )}
                          >
                            Indicator Dashboard
                          </button>
                        </div>
                        <div className="h-[calc(100%-40px)] overflow-y-auto">
                          {analysisTab === "explain" ? (
                            <TerminalExplainability analysis={analysis} />
                          ) : (
                            <TerminalIndicatorDashboard analysis={analysis} />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {!analysis && !loadingAnalysis && (
            <div className="flex-1 grid place-items-center text-muted">
              Select a symbol to load the chart
            </div>
          )}

          {loadingAnalysis && (
            <div className="flex-1 grid place-items-center">
              <div className="text-center">
                <div className="h-8 w-8 rounded-full border-2 border-white/20 border-t-mint animate-spin-slow mx-auto mb-4" />
                <p className="text-muted">Loading {timeframe} analysis for {symbol}…</p>
              </div>
            </div>
          )}
        </section>

        {/* Right Panel - Watchlist & Detail (in normal flex flow) */}
        <TerminalRightPanel
          activeSymbol={symbol}
          onSymbolChange={setSymbol}
          watchlist={watchlist}
          activeAnalysis={analysis ?? undefined}
          isAuthenticated={isAuthenticated}
          onAskAI={handleAskAI}
        />
      </main>

      {/* AI Analyst Modal (placeholder) */}
      {aiAnalystOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="AI Analyst">
          <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0d1117] p-6 shadow-2xl max-h-[80dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display text-xl font-bold text-white">Ask AI Analyst</h2>
              <button
                type="button"
                onClick={() => setAiAnalystOpen(false)}
                className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white/[0.03] text-muted hover:text-fg"
                aria-label="Close"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <p className="text-sm text-muted">
                Ask the AI Analyst about <span className="font-semibold text-fg">{symbol}</span> on the {timeframe} timeframe.
                This uses BVsmart Analysis (5 BVcredit per message).
              </p>
              <textarea
                className="w-full min-h-[120px] rounded-xl border border-line bg-ink px-4 py-3 text-sm text-fg placeholder:text-faint focus:border-mint/50 focus:outline-none resize-none"
                placeholder="e.g., What's your view on BTCUSD given the current EMA alignment and RSI level?"
                aria-label="Your question for the AI Analyst"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAiAnalystOpen(false)}
                  className="btn btn-ghost"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!isAuthenticated}
                  className="btn btn-primary"
                >
                  Ask AI Analyst (5 BVcredit)
                </button>
              </div>
              {!isAuthenticated && (
                <p className="text-center text-xs text-faint">
                  Sign in to use BVsmart Analysis
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}