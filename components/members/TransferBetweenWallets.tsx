"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type WalletDef = {
  key: string;
  name: string;
  balance: number;
};

type WalletType = "main" | "analisis" | "plugin" | "trading" | "bonus";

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
  bonus: "Bonus Wallet",
};

const WITHDRAWABLE_WALLETS: WalletType[] = ["bonus", "trading"];

/**
 * Transfer BVcredit between the member's own wallets.
 * Calls POST /api/wallet/transfer (atomic server-side RPC).
 *
 * Directional rules (enforced server-side):
 * - Allowed: bonus -> main / analisis / plugin / trading
 * - Allowed: trading -> main / analisis / plugin / bonus
 * - Blocked: main / analisis / plugin -> bonus (top-up/withdrawal abuse prevention)
 */
export function TransferBetweenWallets({ wallets }: { wallets: WalletDef[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [fromWallet, setFromWallet] = useState<WalletType>("main");
  const [toWallet, setToWallet] = useState<WalletType>("main");
  const [amount, setAmount] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  // Initialize from URL search params (e.g. ?from=bonus&to=main) set by shortcut buttons.
  useEffect(() => {
    if (initialized) return;
    const fromParam = searchParams.get("from") as WalletType | null;
    const toParam = searchParams.get("to");
    if (fromParam === "bonus" || fromParam === "trading") {
      setFromWallet(fromParam);
      const toWalletType = (toParam === "bonus" || toParam === "main" || toParam === "analisis" || toParam === "plugin" ? toParam : "main") as WalletType;
      setToWallet(toWalletType);
    } else if (fromParam === "main") {
      setFromWallet("main");
      setToWallet((toParam || "analisis") as WalletType);
    }
    setInitialized(true);
  }, [searchParams, initialized]);

  const fromDef = wallets.find((w) => w.key === fromWallet);
  const toDef = wallets.find((w) => w.key === toWallet);
  const fromBalance = Number(fromDef?.balance ?? 0);
  const toBalance = Number(toDef?.balance ?? 0);
  const usdPreview = Number.isFinite(Number(amount)) ? (Number(amount) / 100).toFixed(2) : "0.00";

  const amountNum = Number(amount);
  const belowMinimum = amount.trim() !== "" && (!Number.isFinite(amountNum) || amountNum < 1);
  const exceedsBalance = Number.isFinite(amountNum) && amountNum > fromBalance;
  const isWithdrawableSource = WITHDRAWABLE_WALLETS.includes(fromWallet);

  // TO WALLET: excludes the FROM wallet.
  // Bonus Wallet can only be a destination when FROM is Trading Wallet
  // (all other inbound transfers to bonus are blocked server-side).
  const availableToWallets = wallets.filter(
    (w) => w.key !== fromWallet && (w.key !== "bonus" || fromWallet === "trading"),
  );

  // When switching FROM to a withdrawable wallet, default TO to Main.
  // Also reset TO if it's no longer valid for the new FROM wallet.
  useEffect(() => {
    if (!initialized) return;
    if (isWithdrawableSource && toWallet !== "main") {
      setToWallet("main");
    } else if (!isWithdrawableSource && !availableToWallets.some((w) => w.key === toWallet)) {
      setToWallet(availableToWallets[0]?.key as WalletType ?? "analisis");
    }
  }, [fromWallet, isWithdrawableSource, initialized, toWallet, availableToWallets]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!Number.isFinite(amountNum) || amountNum < 1 || !Number.isInteger(amountNum)) {
      setError("Enter a valid BVcredit amount (whole number >= 1).");
      return;
    }
    if (fromWallet === toWallet) {
      setError("Source and destination wallets must be different.");
      return;
    }
    if (amountNum > fromBalance) {
      setError("Source wallet balance is insufficient.");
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
        setError(data.message ?? "Transfer could not be completed. Please try again.");
        return;
      }
      setMessage(
        data.idempotent_replay
          ? "This transfer was already processed previously (idempotent replay)."
          : "BVcredit transfer successful.",
      );
      setAmount("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const setMax = () => {
    setAmount(String(Math.floor(fromBalance)));
  };

  return (
    <section id="transfer-bvcredit" className="mt-6">
      <div className="rounded-xl border border-line bg-ink/40 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <p className="label">Wallet Transfer</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-white">Transfer BVcredit</h2>
          </div>
          <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            1 BVcredit = $0.01 USD
          </span>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {/* Row 1: FROM | TO wallets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block w-full min-w-0">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                  FROM WALLET
                </span>
                <select
                  value={fromWallet}
                  onChange={(e) => {
                    const v = e.target.value as WalletType;
                    setFromWallet(v);
                    if (v === "trading") {
                      setToWallet("main");
                    } else if (v === "bonus") {
                      setToWallet("main");
                    } else if (v === "main") {
                      setToWallet("analisis");
                    } else if (!availableToWallets.some((w) => w.key === toWallet)) {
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
              </label>
              <p className="text-[10px] text-faint">
                Balance: {fromBalance.toLocaleString()} BVcredit (≈ ${(fromBalance / 100).toFixed(2)} USD)
              </p>
            </div>
            <div className="space-y-2">
              <label className="block w-full min-w-0">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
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
              </label>
              <p className="text-[10px] text-faint">
                Balance: {toBalance.toLocaleString()} BVcredit (≈ ${(toBalance / 100).toFixed(2)} USD)
              </p>
            </div>
          </div>

          {/* Helper note for withdrawable sources moving to Main Wallet */}
          {isWithdrawableSource && toWallet === "main" && (
            <p className="text-[10px] text-faint bg-white/[0.02] rounded-lg p-3 mt-1">
              Funds moved from a withdrawable wallet to Main Wallet become internal usage credit and
              cannot be withdrawn back.
            </p>
          )}

          {/* Row 2: AMOUNT + Max button inside input, USD preview */}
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
                <p className="text-[10px] text-faint">
                  ≈ ${usdPreview} USD
                </p>
                {belowMinimum && (
                  <p className="mt-1 text-xs text-amber-200">
                    Enter a valid BVcredit amount (minimum 1).
                  </p>
                )}
                {exceedsBalance && (
                  <p className="mt-1 text-xs text-amber-200">
                    Exceeds source wallet balance ({fromBalance.toLocaleString()} BVcredit).
                  </p>
                )}
              </label>
            </div>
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
            {pending ? "Transferring…" : "Transfer BVcredit"}
          </button>
        </form>
      </div>
    </section>
  );
}
