"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/AuthShell";
import {
  pausePluginSessionAction,
  startPluginSessionAction,
  type ActionState,
} from "@/lib/members/actions";

type SessionRow = {
  id: number;
  status: string;
  strategy: string;
  riskPct: number;
  createdAt: string;
};

/**
 * BVsmart Plug-in session controls.
 *
 * Hybrid pricing (all fees in BVcredit from the BVsmart Plug-in Wallet):
 * - Session activation: 50 BVcredit / week (charged once when starting a session).
 * - Per automated trade: 5 BVcredit per order.
 * - Profit share bonus: 15% of net profit, only when the trade closes profitable.
 *
 * Rules:
 * - A session can only be started when the Plug-in Wallet holds >= 500 BVcredit ($5.00).
 * - Sessions are auto-paused when the Plug-in Wallet falls below 300 BVcredit.
 * - Start is idempotent: replaying the same request never double-charges the activation fee.
 */
export function PluginSessionPanel({
  balance,
  sessions,
  minBalance = 500,
  pauseBalance = 300,
  activationFee = 50,
}: {
  balance: number;
  sessions: SessionRow[];
  minBalance?: number;
  pauseBalance?: number;
  activationFee?: number;
}) {
  const [startState, startAction, startPending] = useActionState<ActionState, FormData>(
    startPluginSessionAction,
    {},
  );
  const [pauseState, pauseAction, pausePending] = useActionState<ActionState, FormData>(
    pausePluginSessionAction,
    {},
  );

  const activeSessions = sessions.filter((s) => s.status === "active");
  const canStart = balance >= minBalance;
  const belowFloor = balance < pauseBalance;
  const activationUsd = (activationFee / 100).toFixed(2);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label">Sessions</p>
          <h2 className="mt-2 font-display text-lg font-semibold text-white">Plug-in session controls</h2>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
            activeSessions.length > 0
              ? "border-mint/30 bg-mint/10 text-mint"
              : "border-line bg-white/[0.04] text-muted"
          }`}
        >
          {activeSessions.length > 0 ? `${activeSessions.length} active` : "No active sessions"}
        </span>
      </div>

      {belowFloor && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] px-4 py-3 text-xs leading-relaxed text-amber-200">
          Your Plug-in Wallet balance ({balance.toLocaleString()} BVcredit) is below the{" "}
          {pauseBalance.toLocaleString()} BVcredit floor. Sessions are auto-paused. Transfer BVcredit from your
          Main Wallet or request a top-up to resume.
        </p>
      )}

      {!canStart && !belowFloor && (
        <p className="rounded-xl border border-line bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-muted">
          A Plug-in Wallet balance of at least {minBalance.toLocaleString()} BVcredit ($
          {(minBalance / 100).toFixed(2)}) is required to start a session. Current balance:{" "}
          {balance.toLocaleString()} BVcredit.
        </p>
      )}

      <div className="rounded-xl border border-line bg-white/[0.02] px-4 py-3">
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Starting a session debits a one-time activation fee of <span className="font-semibold text-fg">
            {activationFee.toLocaleString()} BVcredit (≈ ${activationUsd} USD)
          </span>{" "}
          from your BVsmart Plug-in Wallet. Per-trade fees and profit-share bonuses are charged separately as
          trades execute.
        </p>
      </div>

      <form action={startAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="idempotencyKey" value={crypto.randomUUID()} />
        <label className="block w-full min-w-0 sm:w-32">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
            Risk %
          </span>
          <input
            name="riskPct"
            type="number"
            step="0.5"
            min="0.5"
            max="100"
            defaultValue="1"
            className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
          />
        </label>
        <button
          type="submit"
          disabled={startPending || !canStart}
          title={canStart ? undefined : `Requires at least ${minBalance} BVcredit in the Plug-in Wallet`}
          className="btn btn-primary min-h-[44px] !px-4 !py-2 text-xs disabled:opacity-60"
        >
          {startPending ? "Starting…" : `Start Session (${activationFee} BVcredit)`}
        </button>
      </form>
      <FormAlert error={startState.error} message={startState.message} />

      {sessions.length > 0 && (
        <div className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white/[0.02] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-fg">
                  Session #{s.id} · {s.strategy}
                </p>
                <p className="mt-0.5 text-[11px] text-faint">
                  Risk {s.riskPct}% · Started {new Date(s.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    s.status === "active"
                      ? "border-mint/30 bg-mint/10 text-mint"
                      : "border-amber-400/30 bg-amber-400/10 text-amber-200"
                  }`}
                >
                  {s.status}
                </span>
                {s.status === "active" && (
                  <form action={pauseAction}>
                    <input type="hidden" name="sessionId" value={s.id} />
                    <button
                      type="submit"
                      disabled={pausePending}
                      className="btn btn-ghost min-h-[36px] !px-3 !py-1 text-[11px] disabled:opacity-60"
                    >
                      Pause
                    </button>
                  </form>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <FormAlert error={pauseState.error} message={pauseState.message} />
    </div>
  );
}
