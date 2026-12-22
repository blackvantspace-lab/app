"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/AuthShell";
import {
  addManagedPnlAction,
  approveTopupAction,
  processManagedWithdrawalAction,
  processWithdrawalRequestAction,
  rejectTopupAction,
  type AdminActionState,
} from "@/lib/admin/actions";

const inputCls =
  "w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-xs text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15";

export function TopupDecisionForms({ orderId }: { orderId: number }) {
  const [approveState, approveAction, approvePending] = useActionState<AdminActionState, FormData>(
    approveTopupAction,
    {},
  );
  const [rejectState, rejectAction, rejectPending] = useActionState<AdminActionState, FormData>(
    rejectTopupAction,
    {},
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <form action={approveAction}>
          <input type="hidden" name="orderId" value={orderId} />
          <button
            type="submit"
            disabled={approvePending}
            className="btn btn-primary !px-3 !py-1.5 text-xs disabled:opacity-60"
          >
            {approvePending ? "Approving…" : "Approve"}
          </button>
        </form>
        <form action={rejectAction} className="flex items-center gap-2">
          <input type="hidden" name="orderId" value={orderId} />
          <input
            name="note"
            placeholder="Reason (optional)"
            className="w-36 rounded-lg border border-line-strong bg-white/[0.03] px-2 py-1.5 text-xs text-fg placeholder:text-faint outline-none focus:border-mint/50"
          />
          <button
            type="submit"
            disabled={rejectPending}
            className="btn btn-ghost !px-3 !py-1.5 text-xs text-[#ff9aaa] disabled:opacity-60"
          >
            {rejectPending ? "Rejecting…" : "Reject"}
          </button>
        </form>
      </div>
      <FormAlert error={approveState.error || rejectState.error} message={approveState.message || rejectState.message} />
    </div>
  );
}

export function ManagedWithdrawalDecisionForm({ withdrawalId }: { withdrawalId: number }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    processManagedWithdrawalAction,
    {},
  );

  return (
    <div className="space-y-2">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="withdrawalId" value={withdrawalId} />
        <input name="ref" placeholder="Ref / txid (optional)" className={`${inputCls} w-40`} />
        <button
          type="submit"
          name="decision"
          value="paid"
          disabled={pending}
          className="btn btn-primary !px-3 !py-1.5 text-xs disabled:opacity-60"
        >
          Mark paid
        </button>
        <button
          type="submit"
          name="decision"
          value="rejected"
          disabled={pending}
          className="btn btn-ghost !px-3 !py-1.5 text-xs text-[#ff9aaa] disabled:opacity-60"
        >
          Reject
        </button>
      </form>
      <FormAlert error={state.error} message={state.message} />
    </div>
  );
}

export function WithdrawalRequestDecisionForm({ requestId }: { requestId: number }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    processWithdrawalRequestAction,
    {},
  );

  return (
    <div className="space-y-2">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="requestId" value={requestId} />
        <input name="ref" placeholder="Ref / txid (optional)" className={`${inputCls} w-40`} />
        <button
          type="submit"
          name="decision"
          value="paid"
          disabled={pending}
          className="btn btn-primary !px-3 !py-1.5 text-xs disabled:opacity-60"
        >
          Mark paid
        </button>
        <button
          type="submit"
          name="decision"
          value="rejected"
          disabled={pending}
          className="btn btn-ghost !px-3 !py-1.5 text-xs text-[#ff9aaa] disabled:opacity-60"
        >
          Reject
        </button>
      </form>
      <FormAlert error={state.error} message={state.message} />
    </div>
  );
}

export function ManagedPnlForm() {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    addManagedPnlAction,
    {},
  );

  return (
    <form action={action} className="space-y-3">
      <FormAlert error={state.error} message={state.message} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Member email
          </span>
          <input
            name="email"
            type="email"
            required
            placeholder="member@example.com"
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Period label
          </span>
          <input name="periodLabel" placeholder="Dec 2026" className={inputCls} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Gross PnL (USD)
          </span>
          <input
            name="grossPnlUsd"
            type="number"
            step="0.01"
            required
            placeholder="100.00"
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Platform share %
          </span>
          <input
            name="platformSharePct"
            type="number"
            step="0.01"
            min="0"
            max="100"
            defaultValue="30"
            className={inputCls}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Note
          </span>
          <input name="note" placeholder="Optional note" className={inputCls} />
        </label>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary !py-2 text-xs disabled:opacity-60">
        {pending ? "Saving…" : "Add managed PnL entry"}
      </button>
    </form>
  );
}
