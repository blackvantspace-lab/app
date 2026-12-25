"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type TopupResponse = {
  ok?: boolean;
  error?: string;
  message?: string;
  credits?: number;
};

/**
 * Top-up request form. Minimum top-up: $1.00 USD = 100 BVcredit.
 * Crypto payments go through NOWPayments; network & payment processing fees are
 * paid by the sender, so the platform receives exactly the requested net amount.
 * Manual orders are verified by an admin — no charge is made yet.
 */
export function TopupForm({ minUsd = 1 }: { minUsd?: number }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"crypto" | "manual">("manual");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const amountNum = Number(amount);
  const minCredits = Math.round(minUsd * 100);
  const belowMinimum = amount.trim() !== "" && Number.isFinite(amountNum) && amountNum < minUsd;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError("Enter a valid top-up amount in USD.");
      return;
    }
    if (amountNum < minUsd) {
      setError(`The minimum top-up is $${minUsd.toFixed(2)} USD (${minCredits.toLocaleString()} BVcredit).`);
      return;
    }

    setPending(true);
    try {
      const res = await fetch("/api/topup/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountUsd: amountNum, method }),
      });
      const data = (await res.json()) as TopupResponse;
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Could not create the top-up order. Please try again.");
        return;
      }
      setMessage(data.message ?? "Top-up order created.");
      setAmount("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <label className="block w-full min-w-0">
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
          {`AMOUNT (USD) — MINIMUM ${new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }).format(minUsd)}`}
        </span>
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          min={minUsd}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={minUsd.toFixed(2)}
          aria-invalid={belowMinimum}
          className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
        />
      </label>
      <label className="block w-full min-w-0">
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
          Payment method
        </span>
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value === "crypto" ? "crypto" : "manual")}
          className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
        >
          <option value="manual">Manual transfer (admin verifies proof)</option>
          <option value="crypto">Crypto payment</option>
        </select>
      </label>

      {belowMinimum && (
        <p className="text-xs text-amber-200">
          The minimum top-up is {new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }).format(minUsd)} USD ({minCredits.toLocaleString()} BVcredit).
        </p>
      )}
      {method === "manual" && (
        <p className="text-[11px] leading-relaxed text-faint">
          Order ini perlu disahkan secara manual oleh admin — tiada caj dibuat sehingga bukti pemindahan disemak.
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-bear/30 bg-bear/10 px-3 py-2 text-xs text-[#ff9aaa]">{error}</p>
      )}
      {message && (
        <p className="rounded-xl border border-mint/25 bg-mint/[0.07] px-3 py-2 text-xs text-mint">{message}</p>
      )}

      <button
        type="submit"
        disabled={pending || belowMinimum}
        className="btn btn-primary w-full !py-2.5 text-xs disabled:opacity-60"
      >
        {pending ? "Creating order…" : "Request top-up"}
      </button>
      <p className="text-[11px] leading-relaxed text-faint">
        1 USD = 100 BVcredit. Crypto payments are credited automatically after confirmation. Manual orders
        require admin verification. BVcredit is internal usage credit and is non-withdrawable from this wallet.
      </p>
    </form>
  );
}