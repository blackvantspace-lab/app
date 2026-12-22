"use client";

import Link from "next/link";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";
import { cn, formatPct, formatPrice, formatUpdatedTime, SIGNAL_LABELS } from "@/lib/format";
import type { Analysis, Quote } from "@/lib/types";
import { SignalBadge } from "./SignalBadge";
import { DataModeBadge } from "./DataModeBadge";

type Featured = Pick<
  Analysis,
  "symbol" | "name" | "market" | "decimals" | "prefix" | "brief" | "plan" | "levels" | "score" | "signal" | "confidence"
>;

function AreaChart({ data, up }: { data: number[]; up: boolean }) {
  const W = 440;
  const H = 136;
  const pad = 6;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = pad + (i / (data.length - 1)) * (W - pad * 2);
    const y = pad + (1 - (v - min) / span) * (H - pad * 2 - 8);
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${W - pad},${H} L${pad},${H} Z`;
  const color = up ? "#00e5cc" : "#ff5c7a";
  const end = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden="true">
      <defs>
        <linearGradient id="hero-area-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.2, 0.5, 0.8].map((f) => (
        <line key={f} x1={pad} x2={W - pad} y1={H * f} y2={H * f} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 5" />
      ))}
      <path d={area} fill="url(#hero-area-fill)" />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={end[0]} cy={end[1]} r="9" fill={color} opacity="0.18" />
      <circle cx={end[0]} cy={end[1]} r="3.2" fill={color} />
    </svg>
  );
}

export function HeroDashboard({ quotes, featured, spark }: { quotes: Quote[]; featured: Featured; spark: number[] }) {
  const { quotes: live, updatedAt } = useLiveQuotes(quotes, 2200);
  const hero = live.find((q) => q.symbol === featured.symbol) ?? live[0];
  const others = live.filter((q) => q.symbol !== hero.symbol).slice(0, 3);
  const up = hero.changePct >= 0;
  const markerPos = Math.max(2, Math.min(98, ((featured.score + 100) / 200) * 100));

  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-mint/10 blur-3xl" aria-hidden="true" />
      <div className="card overflow-hidden !rounded-2xl shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        {/* window bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white/[0.02] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-mint/70" />
            </span>
            <span className="label !text-[10px]">BlackVant terminal</span>
          </div>
          <div className="flex min-w-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
            {updatedAt > 0 && (
              <span className="whitespace-nowrap text-[10px] font-medium text-faint">
                Updated {formatUpdatedTime(updatedAt)}
              </span>
            )}
            <DataModeBadge mode={hero.dataMode} />
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* instrument header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Link href={`/markets/${hero.symbol}`} className="font-display text-lg font-bold text-white hover:text-mint">
                  {hero.symbol}
                </Link>
                <span className="rounded-md border border-line bg-white/[0.03] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted uppercase">
                  {featured.market}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted">{hero.name}</p>
            </div>
            <div className="text-right">
              <p className="num text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
                {formatPrice(hero.price, hero.decimals, hero.prefix)}
              </p>
              <p className={cn("num text-xs font-semibold", up ? "text-mint" : "text-bear")}>
                {up ? "▲" : "▼"} {formatPrice(Math.abs(hero.change), hero.decimals, hero.prefix)} ({formatPct(hero.changePct)})
              </p>
            </div>
          </div>

          <div className="mt-3">
            <AreaChart data={spark} up={up} />
          </div>

          {/* AI signal */}
          <div className="mt-4 rounded-xl border border-line bg-ink/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="label flex items-center gap-2">
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-mint" fill="currentColor" aria-hidden="true">
                  <path d="M8 1.5l1.6 4.2 4.4.3-3.4 2.8 1.1 4.3L8 10.7 4.3 13.1l1.1-4.3L2 6l4.4-.3L8 1.5z" />
                </svg>
                AI signal · 1D
              </span>
              <SignalBadge signal={featured.signal} size="md" />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] text-muted">
                <span>
                  Composite score{" "}
                  <span className={cn("num font-semibold", featured.score >= 0 ? "text-mint" : "text-bear")}>
                    {featured.score > 0 ? "+" : ""}
                    {featured.score}/100
                  </span>
                </span>
                <span>
                  Confidence <span className="num font-semibold text-fg">{featured.confidence}%</span>
                </span>
              </div>
              <div className="relative mt-2 h-1.5 rounded-full bg-gradient-to-r from-bear/70 via-white/15 to-mint/80">
                <span
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-white shadow-[0_0_12px_rgba(255,255,255,0.6)]"
                  style={{ left: `${markerPos}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[10px] text-faint">
                <span>Strong sell</span>
                <span>Neutral</span>
                <span>Strong buy</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { k: "Entry", v: featured.plan.entry },
                { k: "Stop", v: featured.plan.stopLoss },
                { k: "Target 1", v: featured.plan.takeProfit1 },
                { k: "Target 2", v: featured.plan.takeProfit2 },
              ].map((cell) => (
                <div key={cell.k} className="rounded-lg border border-line bg-white/[0.02] px-2.5 py-2">
                  <p className="text-[10px] tracking-wider text-faint uppercase">{cell.k}</p>
                  <p className="num mt-0.5 text-xs font-semibold text-fg">{formatPrice(cell.v, hero.decimals, hero.prefix)}</p>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-[10px] text-faint">
              {featured.plan.direction === "long" ? "Long-bias" : "Short-bias"} plan from ATR-based levels · {SIGNAL_LABELS[featured.signal]} · illustrative only
            </p>
          </div>
        </div>

        {/* watchlist strip */}
        <div className="grid grid-cols-1 divide-y divide-white/[0.06] border-t border-line bg-white/[0.015] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {others.map((q) => {
            const qUp = q.changePct >= 0;
            return (
              <Link
                key={q.symbol}
                href={`/markets/${q.symbol}`}
                className="flex min-w-0 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03] sm:block sm:px-4"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted">
                    {q.symbol}
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        q.dataMode === "live" ? "bg-mint" : q.dataMode === "delayed" ? "bg-amber" : "bg-muted",
                      )}
                      aria-hidden="true"
                      title={q.dataMode === "live" ? "LIVE DATA" : q.dataMode === "delayed" ? "DELAYED DATA" : "INDICATIVE DATA"}
                    />
                  </p>
                  <span className="mt-1 inline-flex sm:mt-1.5">
                    <DataModeBadge mode={q.dataMode} compact />
                  </span>
                </div>
                <div className="shrink-0 text-right sm:text-left">
                  <p className="num text-xs text-fg whitespace-nowrap sm:text-sm">
                    {formatPrice(q.price, q.decimals, q.prefix)}
                  </p>
                  <p className={cn("num mt-0.5 text-[11px] font-medium whitespace-nowrap", qUp ? "text-mint" : "text-bear")}>
                    {qUp ? "▲" : "▼"} {formatPct(q.changePct)}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}


