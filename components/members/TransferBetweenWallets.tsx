"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type WalletDef = {
  key: string;
  name: string;
  balance: number;
};

type WalletType = "main" | "analisis" | "plugin" | "trading";

type TransferResponse = {
  ok?: boolean;
  transferId?: number | null;
  from_balance?: number | null;
  to_balance?: number | null;
  idempotent_replay?: boolean;
  error?: string;
  message?: string;
};

const WALLET_LABELS: Record<string, string> = {
  main: "Main Wallet",
  analisis: "BVsmart Analysis Wallet",
  plugin: "BVsmart Plug-in Wallet",
  trading: "BVsmart Trading Wallet",
};

/**
 * Transfer BVcredit between the member's own four wallets.
 * Calls POST /api/wallet/transfer (atomic server-side RPC).
 */
export function TransferBetweenWallets({ wallets }: { wallets: WalletDef[] }) {
  const router = useRouter();
  const [fromWallet, setFromWallet] = useState<WalletType>("main");
  const [toWallet, setToWallet] = useState<WalletType>("analisis");
  const [amount, setAmount] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const fromDef = wallets.find((w) => w.key === fromWallet);
  const toDef = wallets.find((w) => w.key === toWallet);
  const fromBalance = Number(fromDef?.balance ?? 0);
  const toBalance = Number(toDef?.balance ?? 0);

  const amountNum = Number(amount);
  const belowMinimum = amount.trim() !== "" && (!Number.isFinite(amountNum) || amountNum < 1);
  const exceedsBalance = Number.isFinite(amountNum) && amountNum > fromBalance;

  const availableToWallets = wallets.filter((w) => w.key !== fromWallet);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!Number.isFinite(amountNum) || amountNum < 1 || !Number.isInteger(amountNum)) {
      setError("Masukkan jumlah BVcredit yang sah (bilangan bulat >= 1).");
      return;
    }
    if (fromWallet === toWallet) {
      setError("Wallet asal dan tujuan mesti berbeza.");
      return;
    }
    if (amountNum > fromBalance) {
      setError("Baki wallet asal tidak mencukupi.");
      return;
    }

    setPending(true);
    try {
      const res = await fetch("/api/wallet/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from_wallet: fromWallet, to_wallet: toWallet, amount_credits: Math.round(amountNum) }),
      });
      const data = (await res.json()) as TransferResponse;
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Pindahan tidak boleh selesai. Sila cuba lagi.");
        return;
      }
      setMessage(
        data.idempotent_replay
          ? "Pindahan ini telah diproses sebelumnya (idempotent replay)."
          : "Pindahan BVcredit berjaya.",
      );
      setAmount("");
      router.refresh();
    } catch {
      setError("Ralat rangkaian. Sila cuba lagi.");
    } finally {
      setPending(false);
    }
  };

  const setMax = () => {
    setAmount(String(Math.floor(fromBalance)));
  };

  return (
    <section className="mt-6">
      <div className="rounded-xl border border-line bg-ink/40 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <p className="label">Pindahan Antara Wallet</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-white">Transfer BVcredit</h2>
          </div>
          <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            1 BVcredit = $0.01 USD
          </span>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block w-full min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                FROM WALLET
              </span>
              <select
                value={fromWallet}
                onChange={(e) => {
                  const v = e.target.value as WalletType;
                  setFromWallet(v);
                  if (toWallet === v) {
                    setToWallet(availableToWallets[0]?.key as WalletType ?? "main");
                  }
                }}
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
              >
                {wallets.map((w) => (
                  <option key={w.key} value={w.key}>
                    {WALLET_LABELS[w.key] ?? w.key} — {w.balance.toLocaleString()} BVcredit
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-faint">
                Baki: {fromBalance.toLocaleString()} BVcredit (≈ ${(fromBalance / 100).toFixed(2)} USD)
              </p>
            </label>
            <label className="block w-full min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                TO WALLET
              </span>
              <select
                value={toWallet}
                onChange={(e) => setToWallet(e.target.value as WalletType)}
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
              >
                {availableToWallets.map((w) => (
                  <option key={w.key} value={w.key}>
                    {WALLET_LABELS[w.key] ?? w.key}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-faint">
                Baki: {toBalance.toLocaleString()} BVcredit (≈ ${(toBalance / 100).toFixed(2)} USD)
              </p>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block w-full min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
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
                  className="box-border block w-full pr-10 min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
                />
                <button
                  type="button"
                  onClick={setMax}
                  disabled={pending || fromBalance < 1}
                  className="absolute right-2 top-2 h-7 rounded-md border border-line bg-white/[0.05] px-2 text-[10px] text-faint outline-none transition hover:bg-white/[0.1] disabled:opacity-50"
                >
                  Max
                </button>
              </div>
              {belowMinimum && (
                <p className="mt-1 text-xs text-amber-200">
                  Masukkan jumlah BVcredit yang sah (minimal 1).
                </p>
              )}
              {exceedsBalance && (
                <p className="mt-1 text-xs text-amber-200">
                  Melebihi baki wallet asal ({fromBalance.toLocaleString()} BVcredit).
                </p>
              )}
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
            disabled={pending || belowMinimum || exceedsBalance || amountNum < 1 || fromWallet === toWallet}
            className="btn btn-primary w-full !py-2.5 text-xs disabled:opacity-60"
          >
            {pending ? "Memindah…" : "Transfer BVcredit"}
          </button>
        </form>
      </div>
    </section>
  );
}
