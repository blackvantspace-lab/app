"use client";

import { useActionState } from "react";
import { saveAnalysis, type ActionState } from "@/lib/members/actions";
import { FormAlert } from "@/components/auth/AuthShell";

export function SaveAnalysisForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveAnalysis, {});

  return (
    <form action={action} className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
      <p className="label">Save analysis</p>
      <h2 className="mt-2 font-display text-lg font-semibold text-white">Save an analysis snapshot</h2>
      <p className="mt-2 text-sm text-muted">Store a note about an instrument or setup for later reference.</p>
      <div className="mt-4 space-y-3">
        <FormAlert error={state.error} message={state.message} />
        <div className="grid w-full min-w-0 gap-3 sm:grid-cols-2">
          <label className="block w-full min-w-0">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Symbol</span>
            <input name="symbol" required placeholder="e.g. BTCUSD" className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm" />
          </label>
          <label className="block w-full min-w-0">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Timeframe</span>
            <select name="timeframe" defaultValue="1D" className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm">
              <option value="1H" className="bg-[#0d1117]">1H</option>
              <option value="4H" className="bg-[#0d1117]">4H</option>
              <option value="1D" className="bg-[#0d1117]">1D</option>
            </select>
          </label>
          <label className="block w-full min-w-0">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Signal (optional)</span>
            <input name="signal" placeholder="e.g. BUY" className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm" />
          </label>
          <label className="block w-full min-w-0">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Score (optional)</span>
            <input name="score" type="number" step="0.01" placeholder="e.g. 42" className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm" />
          </label>
        </div>
        <label className="block w-full min-w-0">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Title (optional)</span>
          <input name="title" placeholder="e.g. London breakout setup" className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm" />
        </label>
        <label className="block w-full min-w-0">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Notes (optional)</span>
          <textarea name="notes" rows={3} placeholder="What did you see? Entry/invalidations/plan..." className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm" />
        </label>
        <button type="submit" disabled={pending} className="btn btn-primary w-full !py-2.5 disabled:opacity-60 sm:w-auto">
          {pending ? "Saving…" : "Save analysis"}
        </button>
      </div>
    </form>
  );
}
