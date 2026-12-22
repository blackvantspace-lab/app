"use client";

import { useActionState } from "react";
import { addToWatchlist, type ActionState } from "@/lib/members/actions";
import { FormAlert } from "@/components/auth/AuthShell";

export function WatchlistManager() {
  const [state, action, pending] = useActionState<ActionState, FormData>(addToWatchlist, {});

  return (
    <form action={action} className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
      <p className="label">Add symbol</p>
      <h2 className="mt-2 font-display text-lg font-semibold text-white">Add to watchlist</h2>
      <div className="mt-4 space-y-3">
        <FormAlert error={state.error} message={state.message} />
        <div className="grid w-full min-w-0 gap-3 sm:grid-cols-3">
          <label className="block w-full min-w-0 sm:col-span-1">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Symbol</span>
            <input
              name="symbol"
              required
              placeholder="e.g. XAUUSD"
              className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm"
            />
          </label>
          <label className="block w-full min-w-0 sm:col-span-1">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Market</span>
            <select
              name="market"
              className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm"
              defaultValue=""
            >
              <option value="" className="bg-[#0d1117]">Select (optional)</option>
              <option value="forex" className="bg-[#0d1117]">Forex</option>
              <option value="crypto" className="bg-[#0d1117]">Crypto</option>
              <option value="stocks" className="bg-[#0d1117]">Stocks</option>
            </select>
          </label>
          <label className="block w-full min-w-0 sm:col-span-1">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Note (optional)</span>
            <input
              name="notes"
              placeholder="e.g. watch for breakout"
              className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm"
            />
          </label>
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary w-full !py-2.5 disabled:opacity-60 sm:w-auto">
          {pending ? "Adding…" : "Add symbol"}
        </button>
      </div>
    </form>
  );
}
