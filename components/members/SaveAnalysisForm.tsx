"use client";

import { useEffect, useState, useActionState } from "react";
import Link from "next/link";
import { saveAnalysis, type ActionState } from "@/lib/members/actions";
import { FormAlert } from "@/components/auth/AuthShell";
import { InstrumentCombobox } from "./InstrumentCombobox";

interface SaveAnalysisFormProps {
  /** feature_pricing.save_analysis cost in BVcredit. */
  cost: number;
  /** Current BVsmart Analysis Wallet balance. */
  balance: number;
  /** Members with >= screener_full balance may auto-fill signal/score from the engine. */
  canPrefill: boolean;
}

export function SaveAnalysisForm({ cost, balance, canPrefill }: SaveAnalysisFormProps) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveAnalysis, {});
  const [saveId, setSaveId] = useState("");
  const [signal, setSignal] = useState("");
  const [score, setScore] = useState("");
  const [symbol, setSymbol] = useState("");
  const [prefillNotice, setPrefillNotice] = useState<string | null>(null);

  // Per-attempt nonce: stable across retries of the same submit (idempotent
  // charge), regenerated after every successful save.
  useEffect(() => {
    setSaveId(crypto.randomUUID());
  }, []);
  useEffect(() => {
    if (state.message) setSaveId(crypto.randomUUID());
  }, [state.message]);

  const affordable = balance >= cost;

  // Auto-fill signal/score from the engine when the member holds the brief-reading entitlement.
  useEffect(() => {
    if (!canPrefill || !symbol) return;
    let cancelled = false;
    setPrefillNotice(null);
    fetch(`/api/member/analyze?symbol=${encodeURIComponent(symbol)}&brief=1`, { cache: "no-store" })
      .then(async (res) => (res.ok ? ((await res.json()) as { locked?: boolean; signal?: string; score?: number }) : null))
      .then((data) => {
        if (cancelled || !data || data.locked) return;
        if (data.signal) setSignal(data.signal.replace(/_/g, " "));
        if (typeof data.score === "number") setScore(String(data.score));
        setPrefillNotice(`Auto-filled from the 1D engine for ${symbol}.`);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [symbol, canPrefill]);

  return (
    <form action={action} className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
      <input type="hidden" name="saveId" value={saveId} />
      <p className="label">Save analysis</p>
      <h2 className="mt-2 font-display text-lg font-semibold text-white">Save an analysis snapshot</h2>
      <p className="mt-2 text-sm text-muted">
        Save Analysis costs <span className="font-semibold text-fg">{cost} BVcredit</span> from your BVsmart
        Analysis Wallet.
      </p>
      <p className="mt-1 text-xs text-faint">
        Analysis Wallet balance: <span className="font-semibold text-mint">{balance.toLocaleString()} BVcredit</span>
        {!affordable && (
          <>
            {" "}— below the {cost} BVcredit cost.{" "}
            <Link href="/members/wallet" className="font-medium text-mint hover:underline">
              Transfer from Main Wallet →
            </Link>
          </>
        )}
      </p>
      <div className="mt-4 space-y-3">
        <FormAlert error={state.error} message={state.message} />
        {state.cta && state.error && (
          <Link
            href={state.cta.href}
            className="btn btn-primary inline-flex !h-9 !px-4 !py-0 text-xs font-semibold"
          >
            {state.cta.label} →
          </Link>
        )}
        <div className="grid w-full min-w-0 gap-3 sm:grid-cols-2">
          <label className="block w-full min-w-0">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Symbol</span>
            <InstrumentCombobox
              name="symbol"
              onSelect={setSymbol}
              inputClassName="rounded-xl border-line-strong bg-white/[0.03] px-4 py-3 text-base sm:text-sm"
            />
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
            <input
              name="signal"
              value={signal}
              onChange={(e) => setSignal(e.target.value)}
              placeholder={canPrefill ? "Auto-filled from the engine" : "e.g. BUY"}
              className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm"
            />
          </label>
          <label className="block w-full min-w-0">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Score (optional)</span>
            <input
              name="score"
              type="number"
              step="0.01"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              placeholder={canPrefill ? "Auto-filled from the engine" : "e.g. 42"}
              className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm"
            />
          </label>
        </div>
        {prefillNotice && <p className="text-[11px] text-faint">{prefillNotice}</p>}
        {!canPrefill && (
          <p className="text-[11px] leading-relaxed text-faint">
            Signal and score are left manual: engine auto-fill needs at least 5 BVcredit in your BVsmart Analysis
            Wallet. The {cost} BVcredit save charge still applies.
          </p>
        )}
        <label className="block w-full min-w-0">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Title (optional)</span>
          <input name="title" placeholder="e.g. London breakout setup" className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm" />
        </label>
        <label className="block w-full min-w-0">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Notes (optional)</span>
          <textarea name="notes" rows={3} placeholder="What did you see? Entry/invalidations/plan..." className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm" />
        </label>
        <button
          type="submit"
          disabled={pending || !affordable}
          title={affordable ? undefined : `Requires ${cost} BVcredit in your BVsmart Analysis Wallet`}
          className="btn btn-primary w-full !py-2.5 disabled:opacity-60 sm:w-auto"
        >
          {pending ? "Saving…" : `Save analysis (${cost} BVcredit)`}
        </button>
      </div>
    </form>
  );
}