"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { cn, formatCompact, formatPct, formatPrice, formatUpdatedTime } from "@/lib/format";
import { INSTRUMENTS, TIMEFRAMES, getInstrument } from "@/lib/instruments";
import type { Instrument, Market, SignalType, Timeframe, DataMode, AnalysisResponse } from "@/lib/types";
import { isAnalysisPreview } from "@/lib/types";
import { TerminalHeatmapSidebar } from "./TerminalHeatmapSidebar";
import { TerminalRightPanel } from "./TerminalRightPanel";
import { InstrumentCombobox } from "@/components/members/InstrumentCombobox";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { DataModeBadge } from "@/components/DataModeBadge";
import {
  IconSearch,
  IconChart,
  IconLayers,
  IconRefreshCw,
  IconMenu,
  IconX,
  IconClock,
} from "@/components/Icons";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";
import { useTerminalState } from "@/hooks/useTerminalState";
import { summarizeDataModes } from "@/lib/market/public";

/** White-label feed cue words for the global data-status pill. */
const FEED_CUE: Record<DataMode, string> = {
  live: "LIVE",
  delayed: "DELAYED",
  demo: "INDICATIVE",
};

// Reuse the same chart component mounted on /markets/[symbol] — no separate
// terminal chart wrapper. Client-only (Lightweight-charts-style canvas/SVG
// sizing) with the same SSR opt-out and loading skeleton as the markets page.
const CandleChart = dynamic(() => import("@/components/CandleChart").then((m) => m.CandleChart), {
  ssr: false,
  loading: () => (
    <div className="grid h-[320px] place-items-center text-sm text-muted" role="status" aria-label="Loading price chart">
      Loading chart…
    </div>
  ),
});

/** Hydration-safe viewport check: server and first client render agree (desktop). */
function useIsMobile(breakpoint = 1024): boolean {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, [breakpoint]);
  return isMobile;
}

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
  /** Main Wallet balance in BVcredit. */
  credits: number;
  /** BVsmart Analysis Wallet balance in BVcredit (PAYG AI Analyst). */
  analysisCredits: number;
  isAdmin: boolean;
  initialDataMode?: DataMode;
}

// Ticker strip symbols - curated majors across all three asset classes
// (full canonical symbols; the full 51-instrument universe lives in the
// watchlist, heatmap and screener).
const TICKER_SYMBOLS = [
  "BTCUSD", "ETHUSD", "SOLUSD", "XRPUSD", "BNBUSD", "DOGEUSD", "ADAUSD", "AVAXUSD", "LINKUSD",
  "EURUSD", "GBPUSD", "XAUUSD", "USDJPY", "USDCHF", "EURJPY",
  "SPY", "QQQ", "NVDA", "AAPL", "TSLA", "MSFT", "JPM", "PLTR", "AVGO", "ORCL",
];

export function TerminalWorkspace({
  isAuthenticated,
  name,
  email,
  credits,
  analysisCredits,
  isAdmin,
  initialDataMode,
}: TerminalWorkspaceProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [heatmapDrawerOpen, setHeatmapDrawerOpen] = useState(false);
  const [rightPanelDrawerOpen, setRightPanelDrawerOpen] = useState(false);
  const [symbolSearchOpen, setSymbolSearchOpen] = useState(false);
  // Single source of truth: URL-synced (?symbol=BTCUSD&tf=1D) so the topbar,
  // ticker, heatmap, chart and AI panel always show the same active instrument.
  const { symbol, timeframe, setSymbol, setTimeframe } = useTerminalState();
  const [dataMode, setDataMode] = useState<DataMode | null>(initialDataMode ?? null);
  const [updatedAt, setUpdatedAt] = useState<number | undefined>(undefined);
  // Gated engine output: full Analysis when the member holds an active
  // terminal_unlock entitlement, otherwise a chart-safe preview (locked).
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [chartHeight, setChartHeight] = useState(560);
  const [liveTime, setLiveTime] = useState(() => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" }));

  const headerRef = useRef<HTMLElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const chartAreaRef = useRef<HTMLDivElement>(null);
  const symbolSearchRef = useRef<HTMLDivElement>(null);
  const reqId = useRef(0);
  const isMobile = useIsMobile(1024);
  const locked = analysis ? isAnalysisPreview(analysis) : false;
  /** Narrowed full engine output (null while locked or loading). */
  const fullAnalysis = analysis && !isAnalysisPreview(analysis) ? analysis : null;

  // Live clock update
  useEffect(() => {
    const interval = setInterval(() => {
      setLiveTime(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" }));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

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

  // Fetch the engine output for the active symbol and timeframe from the
  // PAYG-gated member endpoint: full 7-factor data only with an active
  // terminal_unlock entitlement, otherwise a chart-safe preview (candles +
  // price, no scores). Switching symbol or timeframe reloads automatically.
  useEffect(() => {
    const id = ++reqId.current;
    setLoadingAnalysis(true);
    setAnalysisError(null);

    fetch(`/api/member/analyze?symbol=${encodeURIComponent(symbol)}&tf=${timeframe}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return (await res.json()) as AnalysisResponse;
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
  }, [symbol, timeframe, reloadToken]);

  // Close the topbar symbol search on outside click / escape.
  useEffect(() => {
    if (!symbolSearchOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (!symbolSearchRef.current?.contains(e.target as Node)) setSymbolSearchOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSymbolSearchOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [symbolSearchOpen]);

  // ResizeObserver: the chart wrapper has a CSS-defined height (46vh clamped);
  // derive the SVG viewBox height from the measured content box so candles
  // fill the wrapper exactly — no stretch void between chart and breakdown.
  const hasAnalysis = analysis !== null;
  useEffect(() => {
    const el = chartAreaRef.current;
    if (!el) return;
    const update = () => {
      const style = window.getComputedStyle(el);
      const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const width = el.clientWidth - padX;
      const height = el.clientHeight - padY;
      if (width <= 0 || height <= 0) return;
      // CandleChart reserves ~56px (desktop) / ~72px (mobile) for the OHLC
      // readout above and the EMA legend below the candlestick pane.
      const chrome = isMobile ? 72 : 56;
      const plotHeight = Math.max(200, height - chrome);
      const next = Math.round(Math.min(900, Math.max(300, (800 * plotHeight) / width)));
      setChartHeight((prev) => (prev === next ? prev : next));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasAnalysis, isMobile]);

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

  // Global feed status derived from the same live quotes the ticker/heatmap
  // use (conservative: never reports a mode better than the worst feed in the
  // group). Per-symbol LIVE/DELAYED badges stay on the chart header.
  const globalFeed = useMemo(() => {
    const modesOf = (market: Market): DataMode[] =>
      liveQuotes.filter((q) => getInstrument(q.symbol)?.market === market).map((q) => q.dataMode);
    const crypto = summarizeDataModes(modesOf("crypto"));
    const fxStocks = summarizeDataModes([...modesOf("forex"), ...modesOf("stocks")]);
    return { crypto, fxStocks };
  }, [liveQuotes]);

  // Helper to get live quote for ticker strip
  const getTickerQuote = (sym: string) => liveQuotes.find((q) => q.symbol === sym);

  return (
    // Viewport-locked shell: topbar + ticker stay fixed, the three columns
    // share the remaining height and each scrolls independently (no page
    // scroll, no black voids under the sidebars).
    <div className="flex h-[100dvh] w-full max-w-full flex-col overflow-hidden bg-ink text-fg">
      {/* ============================================================
          TOPBAR LEVEL 1 - Main Toolbar (h-12)
          ============================================================ */}
      <header
        ref={headerRef}
        className="sticky top-0 z-50 h-12 border-b border-line bg-ink/95 backdrop-blur-sm shrink-0"
        role="banner"
      >
        <div className="flex h-full w-full max-w-full min-w-0 items-center justify-between gap-2 px-3 lg:px-5">
          {/* LEFT GROUP: Logo + Symbol Pill + Live Price */}
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto lg:flex-1 lg:justify-start">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open terminal menu"
              aria-expanded={drawerOpen}
              aria-controls="terminal-mobile-nav"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-panel/50 text-fg transition hover:bg-panel hover:border-gold/30 lg:hidden"
            >
              <IconMenu className="h-5 w-5" />
            </button>

            <Link href="/" aria-label="BlackVant home" className="shrink-0 flex items-center gap-1.5 px-1.5">
              <BlackVantLogo variant="mark" size={22} priority />
              <span className="hidden sm:inline font-display text-sm font-bold tracking-[0.18em] text-fg uppercase">
                BlackVant
              </span>
            </Link>

            {/* Heatmap button (mobile only) */}
            <button
              type="button"
              onClick={() => setHeatmapDrawerOpen(true)}
              aria-label="Open watchlist heatmap"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-panel/50 text-fg transition hover:bg-panel hover:border-gold/30 lg:hidden"
            >
              <IconChart className="h-5 w-5" />
            </button>

            <div className="hidden lg:block w-px h-5 bg-line mx-1" aria-hidden="true" />

            {/* Active Symbol Pill + Live Price */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-panel/50 border border-line shrink-0">
              <span className="font-display text-xs font-semibold text-gold uppercase tracking-wide">
                {symbol}
              </span>
              <span className="text-[10px] text-muted px-2 py-0.5 rounded bg-ink/50">
                {timeframe}
              </span>
              <span
                className={cn("font-mono tabular-nums text-sm font-semibold", up ? "text-bull" : "text-bear")}
                title="Latest price from the live quote feed"
              >
                {liveQuote ? formatPrice(liveQuote.price, liveQuote.decimals, liveQuote.prefix) : "—"}
              </span>
              {/* Explicit 24h label: the quote feed moves over 24h, while the
                  chart's last candle is the session candle — never conflate them. */}
              <span
                className={cn("font-mono tabular-nums text-[11px] font-medium", up ? "text-bull" : "text-bear")}
                title={`24h change from the live quote feed. The chart shows the ${timeframe} session candle.`}
              >
                {liveQuote ? `24h ${formatPct(liveQuote.changePct)}` : "24h —"}
              </span>
            </div>
          </div>

          {/* CENTER GROUP: Timeframe Pills */}
          <div className="hidden lg:flex items-center gap-1">
            <div className="w-px h-5 bg-line mx-1" aria-hidden="true" />
            <div className="flex gap-0.5 rounded-lg border border-line bg-ink/60 p-0.5" role="tablist" aria-label="Timeframe">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  role="tab"
                  aria-selected={timeframe === tf}
                  onClick={() => setTimeframe(tf)}
                  className={cn(
                    "h-8 rounded-md px-3 text-xs font-semibold transition-all duration-150 whitespace-nowrap",
                    timeframe === tf
                      ? "bg-gold/15 text-gold border border-gold/30 shadow-[0_0_0_1px_rgba(240,185,11,0.3)]"
                      : "text-muted hover:text-fg hover:bg-panel/50",
                  )}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          {/* RIGHT GROUP: Search, Refresh, Live Clock, Profile/Auth */}
          <div className="flex shrink-0 items-center gap-2 lg:justify-end">
            <div className="hidden lg:flex items-center gap-1.5">
              <div className="w-px h-5 bg-line mx-1" aria-hidden="true" />

              <div ref={symbolSearchRef} className="relative">
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-panel/50 text-muted transition hover:bg-panel hover:text-gold hover:border-gold/30"
                  aria-label="Search symbols"
                  aria-expanded={symbolSearchOpen}
                  aria-controls="terminal-symbol-search"
                  onClick={() => setSymbolSearchOpen((v) => !v)}
                >
                  <IconSearch className="h-4.5 w-4.5" />
                </button>
                {symbolSearchOpen && (
                  <div
                    id="terminal-symbol-search"
                    className="absolute right-0 top-full z-50 mt-2 w-[min(340px,80vw)] rounded-xl border border-line bg-[#0B0F14] p-2 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]"
                  >
                    <InstrumentCombobox
                      name="terminal-symbol-search"
                      placeholder={`Search ${INSTRUMENTS.length} instruments — e.g. BTCUSD, gold, Apple…`}
                      inputClassName="rounded-lg border-line bg-ink/70 px-3 py-2 text-xs sm:text-xs"
                      panelClassName="border-line bg-[#0d1117]"
                      onSelect={(sym) => {
                        setSymbol(sym);
                        setSymbolSearchOpen(false);
                      }}
                    />
                    <p className="mt-1.5 px-1 text-[10px] text-faint">
                      Select an instrument to open it in the terminal.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-panel/50 text-muted transition hover:bg-panel hover:text-gold hover:border-gold/30"
                aria-label="Refresh data"
              >
                <IconRefreshCw className="h-4.5 w-4.5" />
              </button>

              <div className="w-px h-5 bg-line mx-1" aria-hidden="true" />

              <div className="flex items-center gap-1.5 rounded-lg border border-gold/30 bg-gold/5 px-3 py-1.5">
                <IconClock className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                <span className="font-mono tabular-nums text-xs font-semibold text-gold">
                  {liveTime}
                </span>
                <span className="text-[10px] text-faint">UTC</span>
              </div>

              <div className="hidden lg:block w-px h-5 bg-line mx-1" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setRightPanelDrawerOpen(true)}
                aria-label="Open AI analysis panel"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-panel/50 text-fg transition hover:bg-panel hover:border-gold/30 lg:hidden"
              >
                <IconLayers className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2">
                {isAuthenticated ? (
                  <>
                    <span
                      className="inline-flex items-center gap-1 rounded-full border border-gold/30 bg-gold/10 px-2.5 py-1.5 text-[10px] font-semibold text-gold hidden sm:inline-flex"
                      aria-label={`Main Wallet: ${credits.toFixed(2)} BVcredit`}
                      title="Main Wallet balance (BVcredit)"
                    >
                      <span className="hidden md:inline">Main </span>
                      <span>{credits.toFixed(0)} BVC</span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-full border border-mint/30 bg-mint/10 px-2.5 py-1.5 text-[10px] font-semibold text-mint hidden sm:inline-flex"
                      aria-label={`BVsmart Analysis Wallet: ${analysisCredits.toFixed(2)} BVcredit`}
                      title="BVsmart Analysis Wallet balance (BVcredit) — pays for AI Analyst, screener export, saved analysis and terminal unlocks"
                    >
                      <span className="hidden md:inline">Analysis </span>
                      <span>{analysisCredits.toFixed(0)} BVC</span>
                    </span>
                    <Link
                      href="/members"
                      className="btn btn-ghost h-9 !px-3 text-xs font-medium"
                    >
                      {name}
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
        </div>
      </header>

      {/* TOPBAR LEVEL 2 - Global feed status pill + Ticker Strip / Marquee (h-10) */}
      <div className="flex h-10 shrink-0 items-stretch border-b border-line bg-ink/80">
        {/* Global data-status cue — pinned left, outside the scrolling marquee.
            Hidden on small screens so the ticker never gets crowded. */}
        <div
          className="hidden shrink-0 items-center gap-1.5 border-r border-line px-3 sm:flex"
          title={`Crypto feed: ${globalFeed.crypto.toUpperCase()} · Forex & stocks feed: ${globalFeed.fxStocks.toUpperCase()}. Per-symbol feed status is shown on the chart header.`}
          aria-label={`Global feed status: ${FEED_CUE[globalFeed.crypto]} crypto, ${FEED_CUE[globalFeed.fxStocks]} forex and stocks`}
        >
          <span
            className={cn("h-1.5 w-1.5 shrink-0 rounded-full", globalFeed.crypto === "live" ? "bg-mint animate-pulse-dot" : "bg-amber")}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
            {FEED_CUE[globalFeed.crypto]} CRYPTO
            <span className="px-1 text-line">·</span>
            {FEED_CUE[globalFeed.fxStocks]} FX/STOCKS
          </span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden" role="marquee" aria-label="Market ticker">
        <div className="animate-marquee flex items-center gap-6 whitespace-nowrap px-3 lg:px-5" style={{ width: "max-content" }}>
          {TICKER_SYMBOLS.flatMap((sym, idx) => {
            const q = getTickerQuote(sym);
            if (!q) return [];
            const isUp = q.changePct >= 0;
            return [
              <button
                key={`${sym}-${idx}`}
                type="button"
                onClick={() => setSymbol(sym)}
                className="flex items-center gap-2 shrink-0 px-2 py-1 rounded-lg bg-panel/50 border border-line hover:bg-panel hover:border-gold/30 transition-colors cursor-pointer"
                aria-label={`${sym}: ${formatPrice(q.price, q.decimals, q.prefix)} (${formatPct(q.changePct)})`}
              >
                <span className="font-display text-[11px] font-bold text-fg uppercase">{sym}</span>
                <span className={cn("font-mono tabular-nums text-xs font-semibold", isUp ? "text-bull" : "text-bear")}>
                  {formatPrice(q.price, q.decimals, q.prefix)}
                </span>
                <span className={cn("font-mono tabular-nums text-[10px] font-medium", isUp ? "text-bull" : "text-bear")}>
                  {formatPct(q.changePct)}
                </span>
                <span className="text-[9px] text-faint uppercase">Vol: {formatCompact(q.volume || 0)}</span>
              </button>,
              <span key={`sep-${sym}-${idx}`} className="text-line shrink-0 px-2">•</span>
            ];
          })}
        </div>
        </div>
      </div>

      {/* Mobile drawer */}
      <div className={cn("fixed inset-0 z-[70] lg:hidden", !drawerOpen && "hidden")}>
        <button
          type="button"
          aria-label="Close terminal menu"
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          ref={drawerRef}
          id="terminal-mobile-nav"
          role="dialog"
          aria-modal="true"
          aria-label="Terminal menu"
          className="absolute inset-y-0 left-0 flex h-[100dvh] w-[min(290px,88vw)] flex-col overflow-hidden border-r border-line bg-[#0B0F14] pb-[env(safe-area-inset-bottom)] shadow-2xl"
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
                <Link href="/login?next=/terminal" onClick={() => setDrawerOpen(false)} className="mt-2 flex min-h-[44px] items-center justify-center rounded-xl bg-gold px-3 py-2.5 text-sm font-semibold text-ink">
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

      {/* MAIN LAYOUT — three columns share the viewport height */}
      <main id="main-content" className={cn("flex min-h-0 w-full flex-1 overflow-hidden", isMobile ? "flex-col" : "flex-row")}>
        {/* Left Sidebar - Watchlist Heatmap (desktop only) */}
        {!isMobile && (
          <TerminalHeatmapSidebar
            activeSymbol={symbol}
            onSymbolChange={setSymbol}
            quotes={liveQuotes}
            isAuthenticated={isAuthenticated}
            mainCredits={credits}
            analysisCredits={analysisCredits}
          />
        )}

        {/* Center Panel - Chart + Indicator Breakdown (compact vertical flow) */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-ink" role="main" aria-label="Chart workspace">
          {analysis && (
            <>
              {/* Chart Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 bg-panel/50 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="min-w-0">
                    <p className="label truncate">Price action · {analysis.timeframe}</p>
                    <p className="mt-1 text-sm text-fg truncate">
                      {analysis.name} <span className="text-faint">· {analysis.candles.length} candles · EMA 20, 50</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {loadingAnalysis && (
                    <span className="inline-flex items-center gap-2 text-xs text-muted">
                      <span className="h-3.5 w-3.5 rounded-full border-2 border-white/20 border-t-gold animate-spin-slow" />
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

              {/* Chart Area — same component as /markets/[symbol], dynamically
                  imported with ssr:false. Fixed viewport-relative height so the
                  indicator breakdown sits directly beneath it (no void). */}
              <div
                ref={chartAreaRef}
                className={cn(
                  "relative shrink-0 overflow-hidden",
                  isMobile ? "h-[46vh] min-h-[300px] p-2" : "h-[46vh] min-h-[320px] max-h-[520px] p-3 lg:p-4",
                )}
              >
                {/* BV watermark — subtle circular emblem centred behind the candles */}
                <img
                  src="/brand/blackvant-emblem-circle.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="pointer-events-none absolute left-1/2 top-1/2 w-[min(46%,300px)] -translate-x-1/2 -translate-y-1/2 select-none opacity-[0.1]"
                />
                <CandleChart
                  candles={analysis.candles}
                  ema20={analysis.overlays.ema20}
                  ema50={analysis.overlays.ema50}
                  decimals={analysis.decimals}
                  prefix={analysis.prefix}
                  height={chartHeight}
                />
              </div>

              {/* Indicator Breakdown — PAYG-gated: part of the paid AI Analysis
                  unlock (preview members see the chart only, per unit economics). */}
              {fullAnalysis && (
              <div className="mt-3 shrink-0 border-t border-line bg-panel/50 p-3">
                <div className="flex items-center justify-between gap-3 px-3 py-2">
                  <h3 className="label">Indicator breakdown</h3>
                  <span className="text-[10px] text-muted">{analysis.candles.length} candles · {analysis.timeframe}</span>
                </div>
                <div className="divide-y divide-white/[0.05]">
                  {(() => {
                    const a = fullAnalysis!;
                    const fmt = (v: number) => formatPrice(v, analysis.decimals, analysis.prefix);
                    const last = analysis.candles[analysis.candles.length - 1];
                    return [
                      {
                        name: "RSI (14)",
                        value: a.indicators.rsi.toFixed(1),
                        bias:
                          a.indicators.rsi > 70
                            ? "Bearish"
                            : a.indicators.rsi < 30
                              ? "Bullish"
                              : "Neutral",
                      },
                      {
                        name: "MACD (12,26,9)",
                        value: a.indicators.macd.toFixed(2),
                        bias: a.indicators.macdHist > 0 ? "Bullish" : "Bearish",
                      },
                      {
                        name: "MACD Signal",
                        value: a.indicators.macdSignal.toFixed(2),
                        bias: a.indicators.macdHist < 0 ? "Bearish" : "Bullish",
                      },
                      {
                        name: "MA 20",
                        value: fmt(a.indicators.ema20),
                        bias: last.close > a.indicators.ema20 ? "Above" : "Below",
                      },
                      {
                        name: "MA 50",
                        value: fmt(a.indicators.ema50),
                        bias: last.close > a.indicators.ema50 ? "Above" : "Below",
                      },
                      {
                        name: "Volume",
                        value: formatCompact(last.volume ?? 0),
                        bias:
                          last.volume <
                          (a.indicators.volumeAvg20 ?? last.volume ?? 1)
                            ? "Low"
                            : "High",
                      },
                    ];
                  })().map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between gap-3 px-3 py-1.5"
                    >
                      <span className="text-xs text-muted">{row.name}</span>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold",
                            row.bias === "Bullish"
                              ? "border-bull/25 bg-bull/10 text-bull"
                              : row.bias === "Bearish"
                                ? "border-bear/25 bg-bear/10 text-bear"
                                : row.bias === "Above"
                                  ? "border-bull/25 bg-bull/10 text-bull"
                                  : row.bias === "Below"
                                    ? "border-bear/25 bg-bear/10 text-bear"
                                    : row.bias === "Low"
                                      ? "border-bear/25 bg-bear/10 text-bear"
                                      : "border-white/10 bg-white/5 text-muted",
                          )}
                        >
                          {row.bias}
                        </span>
                        <span className={cn("num text-xs font-semibold", row.bias === "Bullish" ? "text-bull" : row.bias === "Bearish" ? "text-bear" : "text-fg")}>
                          {row.value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              )}

              {locked && (
                <div className="mt-3 shrink-0 border-t border-line bg-panel/50 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="label">Indicator breakdown</h3>
                      <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
                        RSI, MACD and moving averages are part of the paid AI Analysis unlock
                        ({isAnalysisPreview(analysis) ? (analysis.unlockCost ?? 5) : 5} BVcredit per symbol, 24h).
                        Price action, EMA 20/50 and volume stay free.
                      </p>
                    </div>
                    <Link
                      href="/members/wallet"
                      className="btn btn-primary h-9 shrink-0 !px-3 !py-0 text-xs font-semibold"
                    >
                      Transfer to Analysis Wallet
                    </Link>
                  </div>
                </div>
              )}
            </>
          )}

          {!analysis && !loadingAnalysis && (
            <div className="flex-1 grid place-items-center text-muted px-4">
              {analysisError ? (
                <div className="text-center max-w-sm">
                  <p className="text-sm text-[#ffb3c0]">{analysisError}</p>
                  <button
                    type="button"
                    onClick={() => setReloadToken((t) => t + 1)}
                    className="btn btn-primary mt-4 !px-4 !py-2 text-xs"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <p className="text-sm">Select a symbol to load the chart</p>
              )}
            </div>
          )}

          {loadingAnalysis && !analysis && (
            <div className="flex-1 grid place-items-center">
              <div className="text-center">
                <div className="h-8 w-8 rounded-full border-2 border-white/20 border-t-gold animate-spin-slow mx-auto mb-4" />
                <p className="text-muted">Loading {timeframe} analysis for {symbol}…</p>
              </div>
            </div>
          )}
        </section>

        {/* Right Panel - Watchlist & Detail (desktop only; mobile via drawer */}
        {!isMobile && (
          <TerminalRightPanel
            activeSymbol={symbol}
            onSymbolChange={setSymbol}
            watchlist={watchlist}
            activeAnalysis={analysis ?? undefined}
            analysisLoading={loadingAnalysis}
            analysisError={analysisError}
            isAuthenticated={isAuthenticated}
            analysisCredits={analysisCredits}
            onUnlocked={() => setReloadToken((t) => t + 1)}
          />
        )}
      </main>

      {/* Mobile Drawers */}
      {heatmapDrawerOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden" onClick={() => setHeatmapDrawerOpen(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <aside className="absolute inset-y-0 right-0 w-[min(320px,100%)] flex flex-col bg-[#07090B] border-l border-line shadow-2xl transform translate-x-0 transition-transform duration-300">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
              <h3 className="text-sm font-bold text-fg uppercase tracking-wide">Watchlist</h3>
              <button
                type="button"
                onClick={() => setHeatmapDrawerOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-white/[0.03] text-muted hover:text-fg"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>
            <TerminalHeatmapSidebar
              activeSymbol={symbol}
              onSymbolChange={setSymbol}
              quotes={liveQuotes}
              isAuthenticated={isAuthenticated}
              mainCredits={credits}
              analysisCredits={analysisCredits}
            />
          </aside>
        </div>
      )}

      {rightPanelDrawerOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden" onClick={() => setRightPanelDrawerOpen(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <aside className="absolute inset-y-0 right-0 w-[min(320px,100%)] flex flex-col bg-[#07090B] border-l border-line shadow-2xl transform translate-x-0 transition-transform duration-300">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
              <h3 className="text-sm font-bold text-fg uppercase tracking-wide">AI Analysis</h3>
              <button
                type="button"
                onClick={() => setRightPanelDrawerOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-white/[0.03] text-muted hover:text-fg"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>
            <TerminalRightPanel
              activeSymbol={symbol}
              onSymbolChange={setSymbol}
              watchlist={watchlist}
              activeAnalysis={analysis ?? undefined}
              analysisLoading={loadingAnalysis}
              analysisError={analysisError}
              isAuthenticated={isAuthenticated}
              analysisCredits={analysisCredits}
              onUnlocked={() => setReloadToken((t) => t + 1)}
            />
          </aside>
        </div>
      )}
    </div>
  );
}