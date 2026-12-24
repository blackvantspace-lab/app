"use client";

import { useState } from "react";
import { cn } from "@/lib/format";
import type { Analysis } from "@/lib/types";
import { BiasPill } from "@/components/SignalBadge";

interface TerminalExplainabilityProps {
  analysis: Analysis;
}

/** Factors visible before the "Show all" toggle keeps the right panel compact. */
const COLLAPSED_COUNT = 3;

export function TerminalExplainability({ analysis }: TerminalExplainabilityProps) {
  const [expanded, setExpanded] = useState(false);
  const a = analysis;

  const reasons = a.reasons;
  const visible = expanded ? reasons : reasons.slice(0, COLLAPSED_COUNT);
  const canToggle = reasons.length > COLLAPSED_COUNT;

  return (
    <section className="card p-4" aria-label="Explainability">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="label">Explainability</p>
          <h2 className="mt-1 font-display text-base font-semibold text-white">Why the engine thinks this</h2>
        </div>
        <span className="hidden rounded-full border border-line bg-white/[0.02] px-2.5 py-1 text-[10px] text-muted sm:inline">
          {reasons.length} weighted factors
        </span>
      </div>

      <ul className="mt-3 divide-y divide-white/[0.05]">
        {visible.map((r) => (
          // Stacked layout (label row above, full-width detail) so the text
          // stays readable in the narrow right-hand terminal column.
          <li key={r.label} className="py-2.5 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-fg">{r.label}</span>
              <BiasPill bias={r.bias}>{r.bias}</BiasPill>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">{r.detail}</p>
          </li>
        ))}
      </ul>

      {canToggle && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={cn(
            "mt-3 w-full rounded-lg border border-line bg-white/[0.02] px-3 py-2 text-[11px] font-semibold transition-colors",
            expanded ? "text-muted hover:bg-white/[0.05] hover:text-fg" : "text-gold hover:bg-gold/10",
          )}
        >
          {expanded ? "Show fewer factors" : `Show all ${reasons.length} factors`}
        </button>
      )}
    </section>
  );
}