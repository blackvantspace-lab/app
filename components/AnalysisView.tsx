"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";
import { cn, formatCompact, formatPct, formatPrice } from "@/lib/format";
import { TIMEFRAMES } from "@/lib/instruments";
import type { Analysis, Quote, Timeframe } from "@/lib/types";
const CandleChart = dynamic(() => import("./CandleChart").then((m) => m.CandleChart), {
  ssr: false,
  loading: () => (
    <div className="grid h-[320px] place-items-center rounded-xl border border-line bg-white/[0.02] sm:h-[380px]" role="status" aria-label="Loading price chart">
      <span className="text-xs text-faint">Loading chart…</span>
    </div>
  ),
});
import { IconArrow, IconShield, IconSparkles } from "./Icons";
import { BiasPill, SignalBadge } from "./SignalBadge";

interface RelatedItem {
  symbol: string;
  name: string;
}

function ScoreMeter({ score }: { score: number }) {
  const marker = Math.max(2, Math.min(98, ((score + 100) / 200) * 100));
  return (
    <div>
      <div className="relative h-1.5 rounded-full bg-gradient-to-r from-bear/70 via-white/15 to-mint/80">
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-white shadow-[0_0_12px_rgba(255,255,255,0.6)]"
          style={{ left: `${marker}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-faint">
        <span>Strong sell</span>
        <span>Neutral</span>
        <span>Strong buy</span>
      </div>
    </div>
  );
}

export function AnalysisView({ initial, related }: { initial: Analysis; related: RelatedItem[] }) {
  const [analysis, setAnalysis] = useState<Analysis>(initial);
  const [loadingTf, setLoadingTf] = useState<Timeframe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const tickQuote = useMemo<Quote>(() => {
    const prevClose = initial.price / (1 + initial.changePct / 100) || initial.price;
    return {
      symbol: initial.symbol,
      name: initial.name,
      market: initial.market,
      price: initial.price,
      prevClose,
      change: initial.price - prevClose,
      changePct: initial.changePct,
      dayHigh: initial.candles[initial.candles.length - 1]?.high ?? initial.price,
      dayLow: initial.candles[initial.candles.length - 1]?.low ?? initial.price,
      volume: 0,
      decimals: initial.decimals,
      prefix: initial.prefix,
      source: initial.source,
    };
  }, [initial]);
  const { quotes: liveQuotes, dirs } = useLiveQuotes(useMemo(() => [tickQuote], [tickQuote]), 2300);
  const live = liveQuotes[0] ?? tickQuote;
  const dir = dirs[live.symbol] ?? 0;

  const a = analysis;
  const fmt = (v: number) => formatPrice(v, a.decimals, a.prefix);
  const up = live.changePct >= 0;

  const chartStats = useMemo(() => {
    const recent = a.candles.slice(-20);
    const avgVol = recent.reduce((acc, c) => acc + c.volume, 0) / Math.max(1, recent.length);
    const lastVol = a.candles[a.candles.length - 1]?.volume ?? 0;
    return [
      { label: "20-bar high", value: fmt(a.levels.high20) },
      { label: "20-bar low", value: fmt(a.levels.low20) },
      { label: "ATR (14)", value: fmt(a.indicators.atr) },
      { label: "Volume vs avg", value: `${(lastVol / (avgVol || 1)).toFixed(2)}x` },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a]);

  async function changeTimeframe(tf: Timeframe) {
    if (tf === a.timeframe || loadingTf) return;
    const id = ++reqId.current;
    setLoadingTf(tf);
    setError(null);
    try {
      const res = await fetch(`/api/analyze?symbol=${encodeURIComponent(a.symbol)}&tf=${tf}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = (await res.json()) as Analysis;
      if (id === reqId.current) setAnalysis(data);
    } catch {
      if (id === reqId.current) setError(`Couldn't load the ${tf} analysis. Please try again.`);
    } finally {
      if (id === reqId.current) setLoadingTf(null);
    }
  }

  const planCells = [
    { label: "Entry", value: a.plan.entry, tone: "text-fg" },
    { label: "Stop loss", value: a.plan.stopLoss, tone: "text-bear" },
    { label: "Target 1", value: a.plan.takeProfit1, tone: "text-mint" },
    { label: "Target 2", value: a.plan.takeProfit2, tone: "text-mint" },
  ];

  return (
    <div>
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-faint">
        <Link href="/markets" className="transition-colors hover:text-mint">
          Markets
        </Link>
        <span>/</span>
        <Link href={`/markets?market=${a.market}`} className="capitalize transition-colors hover:text-mint">
          {a.market}
        </Link>
        <span>/</span>
        <span className="text-muted">{a.symbol}</span>
      </nav>

      {/* Header */}
      <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-mint/20 bg-mint/[0.07] font-display text-lg font-bold text-mint">
              {a.symbol.slice(0, 2)}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">{a.symbol}</h1>
                <span className="rounded-md border border-line bg-white/[0.03] px-2 py-0.5 text-[10px] font-semibold tracking-wider text-muted uppercase">
                  {a.market}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase",
                    a.source === "live" ? "border-mint/25 bg-mint/10 text-mint" : "border-line bg-white/[0.03] text-muted",
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", a.source === "live" ? "bg-mint" : "bg-amber")} />
                  {a.source === "live" ? "Live Data" : "Demo Data"}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">{a.name}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <div>
            <p className="label">Price</p>
            <p className={cn("num mt-1 text-4xl font-semibold tracking-tight transition-colors duration-500", dir > 0 ? "text-mint" : dir < 0 ? "text-bear" : "text-white")}>
              {formatPrice(live.price, a.decimals, a.prefix)}
            </p>
            <p className={cn("num mt-1 text-sm font-semibold", up ? "text-mint" : "text-bear")}>
              {up ? "▲" : "▼"} {formatPct(live.changePct)} <span className="font-normal text-faint">today</span>
            </p>
          </div>
          <div className="hidden text-right text-xs leading-relaxed text-faint sm:block">
            <p>Session high <span className="num text-muted">{fmt(Math.max(live.dayHigh, live.price))}</span></p>
            <p>Session low <span className="num text-muted">{fmt(Math.min(live.dayLow, live.price))}</span></p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-bear/30 bg-bear/10 px-4 py-3 text-sm text-[#ffb3c0]">
          {error}
          <button type="button" className="font-semibold text-white underline-offset-2 hover:underline" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}

      {/* Chart + signal */}
      <div className="mt-8 grid gap-5 lg:grid-cols-12">
        <section className={cn("card p-4 transition-opacity sm:p-5 lg:col-span-8", loadingTf && "opacity-60")} aria-label="Price chart">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-4">
            <div>
              <p className="label">Price action · {a.timeframe}</p>
              <p className="mt-1 text-sm text-fg">
                {a.name} <span className="text-faint">· {a.candles.length} candles · EMA overlays</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              {loadingTf && (
                <span className="inline-flex items-center gap-2 text-xs text-muted">
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-white/20 border-t-mint animate-spin-slow" />
                  Loading {loadingTf}…
                </span>
              )}
              <div className="flex gap-1 rounded-full border border-line bg-ink/60 p-1" role="tablist" aria-label="Timeframe">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    role="tab"
                    aria-selected={a.timeframe === tf}
                    disabled={loadingTf !== null}
                    onClick={() => changeTimeframe(tf)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:cursor-wait",
                      a.timeframe === tf ? "bg-mint text-ink" : "text-muted hover:text-fg",
                    )}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <CandleChart
            candles={a.candles}
            ema20={a.overlays.ema20}
            ema50={a.overlays.ema50}
            decimals={a.decimals}
            prefix={a.prefix}
          />

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-line pt-4 sm:grid-cols-4">
            {chartStats.map((s) => (
              <div key={s.label} className="rounded-xl border border-line bg-white/[0.02] px-3 py-2.5">
                <p className="text-[10px] font-semibold tracking-wider text-faint uppercase">{s.label}</p>
                <p className="num mt-1 text-sm font-semibold text-fg">{s.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Signal panel */}
        <aside className="card flex flex-col p-5 sm:p-6 lg:col-span-4" aria-label="AI signal">
          <div className="flex items-center justify-between">
            <span className="label flex items-center gap-2 !text-mint">
              <IconSparkles className="h-3.5 w-3.5" />
              BlackVant AI signal
            </span>
            <span className="text-[10px] font-semibold tracking-wider text-faint uppercase">{a.timeframe} timeframe</span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <SignalBadge signal={a.signal} size="lg" />
            <p className={cn("num font-display text-3xl font-bold", a.score >= 0 ? "text-mint" : "text-bear")}>
              {a.score > 0 ? "+" : ""}
              {a.score}
              <span className="text-sm font-normal text-faint">/100</span>
            </p>
          </div>

          <div className="mt-4">
            <ScoreMeter score={a.score} />
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Confidence</span>
              <span className="num font-semibold text-fg">{a.confidence}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-gradient-to-r from-mint-2 to-mint" style={{ width: `${a.confidence}%` }} />
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-fg/85">{a.summary}</p>

          <div className="mt-5 rounded-xl border border-line bg-ink/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="label">Illustrative {a.plan.direction}-bias plan</span>
              <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
                R:R {a.plan.riskReward1.toFixed(1)} – {a.plan.riskReward2.toFixed(1)}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
              {planCells.map((c) => (
                <div key={c.label} className="rounded-lg border border-line bg-white/[0.02] px-2.5 py-2">
                  <p className="text-[10px] tracking-wider text-faint uppercase">{c.label}</p>
                  <p className={cn("num mt-0.5 text-xs font-semibold", c.tone)}>{fmt(c.value)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {[
              { label: "Support", value: a.levels.support },
              { label: "Pivot", value: a.levels.pivot },
              { label: "Resistance", value: a.levels.resistance },
            ].map((l) => (
              <div key={l.label} className="rounded-xl border border-line bg-white/[0.02] px-3 py-2.5 text-center">
                <p className="text-[10px] font-semibold tracking-wider text-faint uppercase">{l.label}</p>
                <p className="num mt-1 text-xs font-semibold text-fg">{fmt(l.value)}</p>
              </div>
            ))}
          </div>

          <p className="mt-auto pt-4 text-[11px] leading-relaxed text-faint">
            Levels are ATR-based and illustrative only — not a recommendation. Generated {new Date(a.generatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC from{" "}
            {a.source} data.
          </p>
        </aside>
      </div>

      {/* Reasons + indicators */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <section className="card p-5 sm:p-6 lg:col-span-7" aria-label="Reasoning">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="label">Explainability</p>
              <h2 className="mt-1.5 font-display text-xl font-semibold text-white">Why the engine thinks this</h2>
            </div>
            <span className="hidden rounded-full border border-line bg-white/[0.02] px-3 py-1.5 text-[11px] text-muted sm:inline">
              7 weighted factors
            </span>
          </div>
          <ul className="mt-5 divide-y divide-white/[0.05]">
            {a.reasons.map((r) => (
              <li key={r.label} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:gap-4">
                <div className="flex w-44 shrink-0 items-center justify-between gap-2 sm:justify-start">
                  <span className="text-sm font-semibold text-fg">{r.label}</span>
                  <BiasPill bias={r.bias}>{r.bias}</BiasPill>
                </div>
                <p className="text-sm leading-relaxed text-muted">{r.detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-5 sm:p-6 lg:col-span-5" aria-label="Indicators">
          <p className="label">Indicator dashboard</p>
          <h2 className="mt-1.5 font-display text-xl font-semibold text-white">The numbers behind the signal</h2>
          <div className="mt-4 divide-y divide-white/[0.05]">
            {a.indicatorRows.map((row) => (
              <div key={row.name} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm text-muted">{row.name}</span>
                <div className="flex items-center gap-3">
                  <span className="num text-sm font-medium text-fg">{row.value}</span>
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      row.bias === "bullish" ? "bg-mint" : row.bias === "bearish" ? "bg-bear" : "bg-muted/60",
                    )}
                    title={row.bias}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-4 text-[11px] text-faint">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-mint" /> Bullish</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-muted/60" /> Neutral</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-bear" /> Bearish</span>
          </div>
        </section>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <section className="card mt-5 p-5 sm:p-6" aria-label="Related instruments">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label">Keep exploring</p>
              <h2 className="mt-1.5 font-display text-lg font-semibold text-white">More in {a.market}</h2>
            </div>
            <Link href={`/markets?market=${a.market}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-mint hover:text-white">
              View market <IconArrow className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {related.map((r) => (
              <Link
                key={r.symbol}
                href={`/markets/${r.symbol}`}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.02] px-3.5 py-2 text-xs transition-colors hover:border-mint/30 hover:bg-mint/[0.05]"
              >
                <span className="font-semibold text-fg">{r.symbol}</span>
                <span className="text-faint">{r.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-line bg-white/[0.02] p-4 text-xs leading-relaxed text-faint">
        <IconShield className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p>
          This page is generated automatically from price data by a rules-based technical engine. It is educational
          information, not investment advice or a solicitation. {a.source === "demo" ? "Prices, candles and signals on this page come from simulated demo data. " : ""}
          Always do your own research and manage your risk.
        </p>
      </div>
    </div>
  );
}
