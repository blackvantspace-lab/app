"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/AuthShell";
import { ConfirmSubmitButton } from "@/components/ui/ConfirmSubmitButton";
import {
  addManagedPnlAction,
  approveTopupAction,
  processManagedWithdrawalAction,
  processWithdrawalRequestAction,
  rejectTopupAction,
  setAffiliateStatusAction,
  updateAffiliateSettingsAction,
  type AdminActionState,
} from "@/lib/admin/actions";

const inputCls =
  "box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs";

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
          <ConfirmSubmitButton
            title="Approve top-up?"
            description="This adds BVcredit to the member's Main Wallet and marks the top-up order as paid."
            confirmLabel="Approve"
            disabled={approvePending}
            className="btn btn-primary min-h-[44px] !px-3 !py-1.5 text-xs disabled:opacity-60"
          >
            {approvePending ? "Approving…" : "Approve"}
          </ConfirmSubmitButton>
        </form>
        <form action={rejectAction} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <input type="hidden" name="orderId" value={orderId} />
          <input
            name="note"
            placeholder="Reason (optional)"
            className="box-border w-full min-w-0 max-w-full rounded-lg border border-line-strong bg-white/[0.03] px-2 py-1.5 text-base text-fg placeholder:text-faint outline-none focus:border-mint/50 sm:w-36 sm:text-xs"
          />
          <ConfirmSubmitButton
            title="Reject top-up?"
            description="The order will be marked as rejected and no BVcredit will be credited."
            confirmLabel="Reject"
            disabled={rejectPending}
            className="btn btn-ghost min-h-[44px] !px-3 !py-1.5 text-xs text-[#ff9aaa] disabled:opacity-60"
          >
            {rejectPending ? "Rejecting…" : "Reject"}
          </ConfirmSubmitButton>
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
        <input name="ref" placeholder="Ref / txid (optional)" className={`${inputCls} sm:w-40`} />
        <ConfirmSubmitButton
          name="decision"
          value="paid"
          title="Mark withdrawal as paid?"
          description="The member's wallet will be debited and the request marked as paid."
          confirmLabel="Mark paid"
          disabled={pending}
          className="btn btn-primary min-h-[44px] !px-3 !py-1.5 text-xs disabled:opacity-60"
        >
          Mark paid
        </ConfirmSubmitButton>
        <ConfirmSubmitButton
          name="decision"
          value="rejected"
          title="Reject withdrawal request?"
          description="No wallet debit will be made and the request will be marked as rejected."
          confirmLabel="Reject"
          disabled={pending}
          className="btn btn-ghost min-h-[44px] !px-3 !py-1.5 text-xs text-[#ff9aaa] disabled:opacity-60"
        >
          Reject
        </ConfirmSubmitButton>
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
        <input name="ref" placeholder="Ref / txid (optional)" className={`${inputCls} sm:w-40`} />
        <ConfirmSubmitButton
          name="decision"
          value="paid"
          title="Mark withdrawal as paid?"
          description="The member's wallet will be debited and the request marked as paid."
          confirmLabel="Mark paid"
          disabled={pending}
          className="btn btn-primary min-h-[44px] !px-3 !py-1.5 text-xs disabled:opacity-60"
        >
          Mark paid
        </ConfirmSubmitButton>
        <ConfirmSubmitButton
          name="decision"
          value="rejected"
          title="Reject withdrawal request?"
          description="No wallet debit will be made and the request will be marked as rejected."
          confirmLabel="Reject"
          disabled={pending}
          className="btn btn-ghost min-h-[44px] !px-3 !py-1.5 text-xs text-[#ff9aaa] disabled:opacity-60"
        >
          Reject
        </ConfirmSubmitButton>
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
        <label className="block w-full min-w-0">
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
        <label className="block w-full min-w-0">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Period label
          </span>
          <input name="periodLabel" placeholder="Dec 2026" className={inputCls} />
        </label>
        <label className="block w-full min-w-0">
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
        <label className="block w-full min-w-0">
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


export function AffiliateSettingsForm({
  settings,
}: {
  settings: {
    topup_commission_pct: number;
    plugin_fee_commission_pct: number;
    trading_fee_commission_pct: number;
    ai_usage_commission_pct: number;
    cookie_days: number;
    active: boolean;
  };
}) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    updateAffiliateSettingsAction,
    {},
  );

  return (
    <form action={action} className="space-y-4">
      <FormAlert error={state.error} message={state.message} />
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { name: "topupPct", label: "Top-up %", value: settings.topup_commission_pct },
          { name: "pluginPct", label: "Plug-in fee %", value: settings.plugin_fee_commission_pct },
          { name: "tradingPct", label: "Trading fee %", value: settings.trading_fee_commission_pct },
          { name: "aiPct", label: "AI usage %", value: settings.ai_usage_commission_pct },
        ].map((f) => (
          <label key={f.name} className="block w-full min-w-0">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              {f.label}
            </span>
            <input
              name={f.name}
              type="number"
              step="0.01"
              min="0"
              max="100"
              required
              defaultValue={String(f.value)}
              className={inputCls}
            />
          </label>
        ))}
        <label className="block w-full min-w-0">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Cookie days
          </span>
          <input
            name="cookieDays"
            type="number"
            min="1"
            max="365"
            required
            defaultValue={String(settings.cookie_days)}
            className={inputCls}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex min-h-[40px] items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            name="active"
            defaultChecked={settings.active}
            className="h-4 w-4 rounded border-line-strong bg-white/[0.03] accent-[#00e5cc]"
          />
          Affiliate program active
        </label>
        <button type="submit" disabled={pending} className="btn btn-primary !py-2 text-xs disabled:opacity-60">
          {pending ? "Saving…" : "Save Settings"}
        </button>
      </div>
    </form>
  );
}

export function AffiliateStatusForm({
  profileId,
  status,
}: {
  profileId: string;
  status: string;
}) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    setAffiliateStatusAction,
    {},
  );
  const next = status === "active" ? "suspended" : "active";

  return (
    <div className="space-y-1">
      <form action={action}>
        <input type="hidden" name="profileId" value={profileId} />
        <input type="hidden" name="status" value={next} />
        <ConfirmSubmitButton
          title={next === "suspended" ? "Suspend affiliate?" : "Activate affiliate?"}
          description={
            next === "suspended"
              ? "New referral commissions will not be earned while this affiliate is suspended."
              : "This affiliate will be able to earn referral commissions again."
          }
          confirmLabel={next === "suspended" ? "Suspend" : "Activate"}
          disabled={pending}
          className={`btn min-h-[44px] !px-3 !py-1.5 text-xs disabled:opacity-60 ${
            next === "suspended" ? "btn-ghost text-[#ff9aaa]" : "btn-primary"
          }`}
        >
          {pending ? "…" : next === "suspended" ? "Suspend" : "Activate"}
        </ConfirmSubmitButton>
      </form>
      <FormAlert error={state.error} message={state.message} />
    </div>
  );
}