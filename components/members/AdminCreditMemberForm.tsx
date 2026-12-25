"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FormAlert } from "@/components/auth/AuthShell";
import { creditMemberWalletAction, type AdminActionState } from "@/lib/admin/actions";

const inputCls =
  "box-border block min-h-[44px] w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2.5 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs";

const labelCls = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted";

const WALLETS = [
  { value: "main", label: "Main Wallet" },
  { value: "analysis", label: "BVsmart Analysis Wallet" },
  { value: "plugin", label: "BVsmart Plug-in Wallet" },
  { value: "trading", label: "BVsmart Trading Wallet" },
];

const walletLabel = (value: string) => WALLETS.find((w) => w.value === value)?.label ?? value;

export function AdminCreditMemberForm({ adminEmail }: { adminEmail: string | null }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<AdminActionState, FormData>(creditMemberWalletAction, {});

  const [amount, setAmount] = useState("");
  const [wallet, setWallet] = useState("main");
  const [formKey, setFormKey] = useState(0);
  const lastMessage = useRef<string | undefined>(undefined);

  // On success: reset the form and refresh server data (wallet balances, audit log).
  useEffect(() => {
    if (state.message && state.message !== lastMessage.current) {
      lastMessage.current = state.message;
      setAmount("");
      setFormKey((k) => k + 1);
      router.refresh();
    }
  }, [state.message, router]);

  const amountNum = Number.parseInt(amount, 10);
  const usdEstimate = Number.isFinite(amountNum) && amountNum > 0 ? (amountNum / 100).toFixed(2) : null;

  return (
    <div className="w-full max-w-full min-w-0">
      <FormAlert error={state.error} message={state.message} />

      <form key={formKey} action={formAction} className="mt-4 grid w-full max-w-full min-w-0 gap-4 sm:grid-cols-2">
        {/* Member email — full width on mobile, half on desktop */}
        <div className="w-full min-w-0 sm:col-span-1">
          <label htmlFor="credit-email" className={labelCls}>
            Member Email <span className="text-mint">*</span>
          </label>
          <input
            id="credit-email"
            type="email"
            name="targetEmail"
            required
            autoComplete="email"
            placeholder="member@example.com"
            className={inputCls}
          />
        </div>

        {/* Target wallet */}
        <div className="w-full min-w-0 sm:col-span-1">
          <label htmlFor="credit-wallet" className={labelCls}>
            Target Wallet <span className="text-mint">*</span>
          </label>
          <select
            id="credit-wallet"
            name="targetWallet"
            required
            value={wallet}
            onChange={(e) => setWallet(e.target.value)}
            className={inputCls}
          >
            {WALLETS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.value} — {w.label}
              </option>
            ))}
          </select>
        </div>

        {/* Amount + live USD estimate */}
        <div className="w-full min-w-0 sm:col-span-1">
          <label htmlFor="credit-amount" className={labelCls}>
            Amount (BVcredit) <span className="text-mint">*</span>
          </label>
          <input
            id="credit-amount"
            type="number"
            name="amount"
            required
            min={1}
            step={1}
            inputMode="numeric"
            placeholder="e.g. 100"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={inputCls}
          />
          <p className="mt-1.5 min-h-[16px] text-[11px] text-faint">
            {usdEstimate ? (
              <>
                ≈ <span className="font-semibold text-mint">${usdEstimate}</span> USD · 1 USD = 100 BVcredit
              </>
            ) : (
              "1 USD = 100 BVcredit"
            )}
          </p>
        </div>

        {/* Note */}
        <div className="w-full min-w-0 sm:col-span-1">
          <label htmlFor="credit-note" className={labelCls}>
            Note / Reason <span className="text-faint normal-case">(optional)</span>
          </label>
          <input
            id="credit-note"
            type="text"
            name="note"
            maxLength={200}
            placeholder="Manual top-up / test AI Analyst"
            className={inputCls}
          />
        </div>

        {/* Actions */}
        <div className="flex w-full min-w-0 flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={pending}
            className="btn btn-primary inline-flex min-h-[44px] w-full min-w-0 items-center justify-center gap-2 !px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {pending ? (
              <>
                <span
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink/30 border-t-ink"
                  aria-hidden="true"
                />
                Crediting…
              </>
            ) : (
              <>Credit BVcredit →</>
            )}
          </button>

          <p className="text-[11px] leading-relaxed text-faint sm:ml-auto sm:text-right">
            Credited to <span className="text-fg">{walletLabel(wallet)}</span> · entry type{" "}
            <code className="text-fg">adjustment</code> · logged to audit trail
          </p>
        </div>
      </form>

      {/* Quick self-credit — separate form so it is never nested inside the main one */}
      {adminEmail && (
        <form action={formAction} className="mt-3 w-full min-w-0 border-t border-white/10 pt-3">
          <input type="hidden" name="targetEmail" value={adminEmail} />
          <input type="hidden" name="targetWallet" value="analysis" />
          <input type="hidden" name="amount" value="100" />
          <input type="hidden" name="note" value="Quick self-credit (testing)" />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-[44px] w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-bronze/35 bg-bronze/10 px-4 py-2 text-xs font-semibold text-bronze-2 transition hover:border-bronze/60 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            Quick Credit 100 BVcredit to my Analysis Wallet
          </button>
        </form>
      )}
    </div>
  );
}