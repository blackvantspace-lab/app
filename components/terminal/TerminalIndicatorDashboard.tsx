"use client";

import { cn } from "@/lib/format";
import type { Analysis } from "@/lib/types";

interface TerminalIndicatorDashboardProps {
  analysis: Analysis;
}

export function TerminalIndicatorDashboard({ analysis }: TerminalIndicatorDashboardProps) {
  const a = analysis;

  return (
    <section className="card p-4" aria-label="Indicators">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="label">Indicator dashboard</p>
          <h2 className="mt-1 font-display text-base font-semibold text-white">The numbers behind the signal</h2>
        </div>
      </div>
      <div className="mt-3 divide-y divide-white/[0.05]">
        {a.indicatorRows.map((row) => (
          <div key={row.name} className="flex items-center justify-between gap-3 py-2">
            <span className="text-sm text-muted">{row.name}</span>
            <div className="flex items-center gap-3">
              <span className="num text-sm font-medium text-fg tabular-nums">{row.value}</span>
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
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-faint">
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-mint" /> Bullish</span>
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-muted/60" /> Neutral</span>
        <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-bear" /> Bearish</span>
      </div>
    </section>
  );
}