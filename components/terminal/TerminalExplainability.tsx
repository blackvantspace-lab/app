"use client";

import { cn } from "@/lib/format";
import type { Analysis } from "@/lib/types";
import { BiasPill } from "@/components/SignalBadge";

interface TerminalExplainabilityProps {
  analysis: Analysis;
}

export function TerminalExplainability({ analysis }: TerminalExplainabilityProps) {
  const a = analysis;

  return (
    <section className="card p-4" aria-label="Explainability">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="label">Explainability</p>
          <h2 className="mt-1 font-display text-base font-semibold text-white">Why the engine thinks this</h2>
        </div>
        <span className="hidden rounded-full border border-line bg-white/[0.02] px-2.5 py-1 text-[10px] text-muted sm:inline">
          7 weighted factors
        </span>
      </div>
      <ul className="mt-3 divide-y divide-white/[0.05]">
        {a.reasons.map((r) => (
          <li key={r.label} className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:gap-3">
            <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:w-36 sm:justify-start">
              <span className="text-sm font-semibold text-fg">{r.label}</span>
              <BiasPill bias={r.bias}>{r.bias}</BiasPill>
            </div>
            <p className="min-w-0 break-words text-sm leading-relaxed text-muted">{r.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}