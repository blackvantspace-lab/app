"use client";

import { useActionState } from "react";
import { FormAlert } from "@/components/auth/AuthShell";
import { requestManagedWithdrawalAction, type ActionState } from "@/lib/members/actions";

const inputCls =
  "box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs";

/**
 * BVsmart Trading (Managed Pilot) withdrawal request form.
 * Withdrawals are only possible from the BVsmart Trading Wallet and are
 * processed manually by an admin. No guarantee of principal applies.
 */
export function ManagedWithdrawalForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    requestManagedWithdrawalAction,
    {},
  );

  return (
    <form action={action} className="space-y-3">
      <FormAlert error={state.error} message={state.message} />
      <label className="block w-full min-w-0">
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
          Amount (BVcredit)
        </span>
        <input
          name="amount"
          type="number"
          step="1"
          min="1"
          required
          placeholder="e.g. 1000"
          className={inputCls}
        />
      </label>
      <label className="block w-full min-w-0">
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
          Note / reference (optional)
        </span>
        <input name="ref" placeholder="e.g. Withdrawal request Dec 2026" className={inputCls} />
      </label>
      <button type="submit" disabled={pending} className="btn btn-primary w-full !py-2.5 text-xs disabled:opacity-60">
        {pending ? "Submitting…" : "Request withdrawal"}
      </button>
      <p className="text-[11px] leading-relaxed text-faint">
        Withdrawals (principal / profit) are only available from the BVsmart Trading Wallet under the Managed
        Pilot, and every request is reviewed and processed manually by the admin team. There is no guarantee of
        principal. BVcredit in your other wallets is non-withdrawable.
      </p>
    </form>
  );
}