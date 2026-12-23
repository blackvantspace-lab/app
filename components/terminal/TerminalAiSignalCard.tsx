"use client";

import { cn, formatPrice, formatPct } from "@/lib/format";
import type { Analysis } from "@/lib/types";
import { SignalBadge } from "@/components/SignalBadge";
import { BiasPill } from "@/components/SignalBadge";
import { IconSparkles, IconShield } from "@/components/Icons";

interface TerminalAiSignalCardProps {
  analysis: Analysis;
  livePrice: number;
  className?: string;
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

export function TerminalAiSignalCard({ analysis, livePrice, className }: TerminalAiSignalCardProps) {
  const a = analysis;
  const fmt = (v: number) => formatPrice(v, a.decimals, a.prefix);
  const up = livePrice >= (a.price / (1 + a.changePct / 100) || a.price);

  const planCells = [
    { label: "Entry", value: a.plan.entry, tone: "text-fg" },
    { label: "Stop Loss", value: a.plan.stopLoss, tone: "text-bear" },
    { label: "Target 1", value: a.plan.takeProfit1, tone: "text-mint" },
    { label: "Target 2", value: a.plan.takeProfit2, tone: "text-mint" },
  ];

  return (
    <aside className={cn("card flex flex-col p-4", className)} aria-label="AI signal">
      <div className="flex items-center justify-between">
        <span className="label flex items-center gap-2 text-mint">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24">
            <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          BlackVant AI signal
        </span>
        <span className="text-[10px] font-semibold tracking-wider text-faint uppercase">{a.timeframe} timeframe</span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <SignalBadge signal={a.signal} size="lg" />
        <p className={cn("num font-display text-2xl font-bold", a.score >= 0 ? "text-mint" : "text-bear")}>
          {a.score > 0 ? "+" : ""}
          {a.score}
          <span className="text-sm font-normal text-faint">/100</span>
        </p>
      </div>

      <div className="mt-3">
        <div className="relative h-1.5 rounded-full bg-gradient-to-r from-bear/70 via-white/15 to-mint/80">
          <span
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-white shadow-[0_0_12px_rgba(255,255,255,0.6)]"
            style={{ left: `${Math.max(2, Math.min(98, ((a.score + 100) / 200) * 100))}%` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] text-faint">
          <span>Strong sell</span>
          <span>Neutral</span>
          <span>Strong buy</span>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-muted">
          <span>Confidence</span>
          <span className="num font-semibold text-fg">{a.confidence}%</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <div className="h-full rounded-full bg-gradient-to-r from-mint-2 to-mint" style={{ width: `${a.confidence}%` }} />
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-fg/85">{a.summary}</p>

      <div className="mt-4 rounded-xl border border-line bg-ink/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="label">Illustrative {a.plan.direction}-bias plan</span>
          <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
            R:R {a.plan.riskReward1.toFixed(1)} – {a.plan.riskReward2.toFixed(1)}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {planCells.map((c) => (
            <div key={c.label} className="rounded-lg border border-line bg-white/[0.02] px-2.5 py-1.5">
              <p className="text-[10px] tracking-wider text-faint uppercase">{c.label}</p>
              <p className={cn("num mt-0.5 text-sm font-semibold", c.tone)}>{formatPrice(c.value, a.decimals, a.prefix)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          { label: "Support", value: a.levels.support },
          { label: "Pivot", value: a.levels.pivot },
          { label: "Resistance", value: a.levels.resistance },
        ].map((l) => (
          <div key={l.label} className="rounded-lg border border-line bg-white/[0.02] px-2.5 py-2 text-center">
            <p className="text-[10px] font-semibold tracking-wider text-faint uppercase">{l.label}</p>
            <p className="num mt-0.5 text-sm font-semibold text-fg">{formatPrice(l.value, a.decimals, a.prefix)}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2 text-[10px] text-faint">
        <svg className="h-3.5 w-3.5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24">
          <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M9 12l2.2 2.2L15.5 10" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <span>Levels are ATR-based and illustrative only — not a recommendation.</span>
      </div>
    </aside>
  );
}