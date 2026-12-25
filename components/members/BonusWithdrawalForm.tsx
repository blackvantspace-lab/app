"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { WithdrawalRecord } from "./wallet.types";

type WithdrawResponse = {
  ok?: boolean;
  withdrawalId?: number | null;
  amount_credits?: number | null;
  status?: string;
  payout_method?: string | null;
  payout_address?: string | null;
  created_at?: string | null;
  error?: string;
  message?: string;
};

/**
 * Bonus Withdrawal form + history.
 * Users request withdrawals from the Bonus Wallet (withdrawable commissions
 * and bonuses). Main / Analysis / Plug-in balances are non-withdrawable.
 */
export function BonusWithdrawalForm({
  bonusBalance,
  withdrawals,
  defaultPayoutNetwork,
  defaultPayoutAddress,
}: {
  bonusBalance: number;
  withdrawals: WithdrawalRecord[];
  defaultPayoutNetwork?: string | null;
  defaultPayoutAddress?: string | null;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState(defaultPayoutNetwork ?? "crypto");
  const [payoutAddress, setPayoutAddress] = useState(defaultPayoutAddress ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  const amountNum = Number(amount);
  const usdEquivalent = Number.isFinite(amountNum) ? (amountNum / 100).toFixed(2) : "0.00";
  const belowMinimum = amount.trim() !== "" && (!Number.isFinite(amountNum) || amountNum < 1);
  const exceedsBalance = Number.isFinite(amountNum) && amountNum > bonusBalance;

  // Fetch saved payout wallet on mount if no defaults were passed.
  useEffect(() => {
    if (initialized) return;
    if (!defaultPayoutNetwork && !defaultPayoutAddress) {
      fetch("/api/wallet/payout-wallet")
        .then((res) => res.json())
        .then((data: any) => {
          if (data?.ok && data?.payout_network && data?.payout_address) {
            setPayoutMethod(data.payout_network);
            setPayoutAddress(data.payout_address);
          }
        })
        .catch(() => {
          // Ignore fetch errors; user can still enter manually.
        })
        .finally(() => setInitialized(true));
    } else {
      setInitialized(true);
    }
  }, [defaultPayoutNetwork, defaultPayoutAddress, initialized]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!Number.isFinite(amountNum) || amountNum < 1 || !Number.isInteger(amountNum)) {
      setError("Enter a valid BVcredit amount (whole number >= 1).");
      return;
    }
    if (amountNum > bonusBalance) {
      setError("Bonus Wallet balance is insufficient.");
      return;
    }

    setPending(true);
    try {
      const res = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount_credits: Math.round(amountNum),
          payout_method: payoutMethod,
          payout_address: payoutAddress,
        }),
      });
      const data = (await res.json()) as WithdrawResponse;
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Withdrawal request could not be created. Please try again.");
        return;
      }
      setMessage("Withdrawal request submitted. Pending admin approval.");
      setAmount("");
      setPayoutAddress("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const payoutLabels: Record<string, string> = {
    crypto: "Crypto Wallet Address",
    bank_transfer: "Bank Account / IBAN",
    paypal: "PayPal Email",
  };

  return (
    <section className="mt-6" id="bonus-withdrawal">
      <div className="rounded-xl border border-line bg-ink/40 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <p className="label">Bonus Withdrawal</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-white">
              Request Withdrawal from Bonus Wallet
            </h2>
          </div>
          <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            Balance: {bonusBalance.toLocaleString()} BVcredit (≈ ${(bonusBalance / 100).toFixed(2)} USD)
          </span>
        </div>

        <p className="text-xs text-faint mb-4">
          Only Bonus Wallet balances (referral commissions, profit-share bonuses and rewards) are eligible
          for withdrawal. Main, Analysis and Plug-in balances are internal usage credit and cannot be
          withdrawn. All requests require manual admin approval.
        </p>

        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block w-full min-w-0">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                  AMOUNT (BVcredit)
                </span>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="1"
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    aria-invalid={belowMinimum || exceedsBalance}
                    className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
                  />
                </div>
                <p className="text-[10px] text-faint">≈ ${usdEquivalent} USD</p>
                {belowMinimum && (
                  <p className="mt-1 text-xs text-amber-200">
                    Enter a valid BVcredit amount (minimum 1).
                  </p>
                )}
                {exceedsBalance && (
                  <p className="mt-1 text-xs text-amber-200">
                    Exceeds Bonus Wallet balance ({bonusBalance.toLocaleString()} BVcredit).
                  </p>
                )}
              </label>
            </div>
            <div className="space-y-2">
              <label className="block w-full min-w-0">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                  PAYOUT METHOD
                </span>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value)}
                  className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
                >
                  <option value="crypto">Crypto Wallet</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="paypal">PayPal</option>
                </select>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block w-full min-w-0">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                PAYOUT ADDRESS
              </span>
              <input
                type="text"
                value={payoutAddress}
                onChange={(e) => setPayoutAddress(e.target.value)}
                placeholder={payoutLabels[payoutMethod] ?? "Payout address"}
                aria-invalid={payoutAddress.length < 1}
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
              />
            </label>
          </div>

          {error && (
            <p className="rounded-xl border border-bear/30 bg-bear/10 px-3 py-2 text-xs text-[#ff9aaa]">{error}</p>
          )}
          {message && (
            <p className="rounded-xl border border-mint/25 bg-mint/[0.07] px-3 py-2 text-xs text-mint">{message}</p>
          )}

          <button
            type="submit"
            disabled={pending || belowMinimum || exceedsBalance || amountNum < 1 || payoutAddress.length < 1}
            className="btn btn-primary w-full !py-2.5 text-xs disabled:opacity-60"
          >
            {pending ? "Submitting…" : "Request Withdrawal"}
          </button>
        </form>

        {/* Withdrawal history */}
        {(withdrawals ?? []).length > 0 && (
          <div className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-faint mb-3">
              Withdrawal History
            </h3>
            <div className="rounded-xl border border-line bg-white/[0.02] overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-white/[0.02]">
                    <th className="px-3 py-2 text-xs text-faint">Date</th>
                    <th className="px-3 py-2 text-xs text-faint">Amount</th>
                    <th className="px-3 py-2 text-xs text-faint">Method</th>
                    <th className="px-3 py-2 text-xs text-faint">Address</th>
                    <th className="px-3 py-2 text-xs text-faint">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(withdrawals ?? []).map((w) => (
                    <tr key={w.id}>
                      <td className="px-3 py-3 text-muted">
                        {new Date(w.created_at).toLocaleString()}
                      </td>
                      <td className="px-3 py-3 text-fg">
                        {w.amount_credits.toLocaleString()} BVcredit
                      </td>
                      <td className="px-3 py-3 text-muted">{w.payout_method}</td>
                      <td className="px-3 py-3 text-muted truncate max-w-[200px]">
                        {w.payout_address}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] ${
                            w.status === "paid"
                              ? "border-mint/50 bg-mint/[0.1] text-mint"
                              : w.status === "rejected"
                                ? "border-bear/50 bg-bear/[0.1] text-[#ff9aaa]"
                                : w.status === "approved"
                                  ? "border-mint/50 bg-mint/[0.1] text-mint"
                                  : "border-line bg-white/[0.05] text-faint"
                          }`}
                        >
                          {w.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
