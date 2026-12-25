"use client";

import { useEffect, useState } from "react";

type PayoutWallet = {
  payout_network: string | null;
  payout_address: string | null;
  wallet_label: string | null;
  updated_at: string | null;
};

type SaveResponse = {
  ok?: boolean;
  payout_network?: string | null;
  payout_address?: string | null;
  wallet_label?: string | null;
  message?: string;
  error?: string;
};

/**
 * Saved Payout Wallet form.
 * Lets members save/update their default crypto payout wallet address.
 * Calls GET/POST /api/wallet/payout-wallet.
 */
export function SavedPayoutWalletForm({ userId }: { userId: string }) {
  const [payoutNetwork, setPayoutNetwork] = useState("");
  const [payoutAddress, setPayoutAddress] = useState("");
  const [walletLabel, setWalletLabel] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  const VALID_NETWORKS = [
    { value: "USDT (TRC20)", label: "USDT (TRC20)" },
    { value: "USDT (BEP20)", label: "USDT (BEP20)" },
    { value: "USDT (ERC20)", label: "USDT (ERC20)" },
    { value: "BTC", label: "BTC" },
    { value: "ETH", label: "ETH" },
    { value: "SOL", label: "SOL" },
  ];

  useEffect(() => {
    fetch("/api/wallet/payout-wallet")
      .then((res) => res.json())
      .then((data: any) => {
        if (data?.ok) {
          setPayoutNetwork(data.payout_network ?? "");
          setPayoutAddress(data.payout_address ?? "");
          setWalletLabel(data.wallet_label ?? "");
        }
      })
      .catch(() => {
        // Ignore fetch errors; form starts empty.
      })
      .finally(() => setInitialized(true));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!payoutNetwork) {
      setError("Select a payout network.");
      return;
    }
    if (payoutAddress.length < 1 || payoutAddress.length > 255) {
      setError("Enter a valid payout wallet address.");
      return;
    }

    setPending(true);
    try {
      const res = await fetch("/api/wallet/payout-wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payout_network: payoutNetwork,
          payout_address: payoutAddress,
          wallet_label: walletLabel || null,
        }),
      });
      const data = (await res.json()) as SaveResponse;
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Could not save payout wallet. Please try again.");
        return;
      }
      setMessage("Payout wallet saved.");
      setPending(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="rounded-xl border border-line bg-ink/40 p-4 sm:p-6">
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block w-full min-w-0">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                PAYOUT NETWORK
              </span>
              <select
                value={payoutNetwork}
                onChange={(e) => setPayoutNetwork(e.target.value)}
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
              >
                {VALID_NETWORKS.map((n) => (
                  <option key={n.value} value={n.value}>
                    {n.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="space-y-2">
            <label className="block w-full min-w-0">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                WALLET LABEL (OPTIONAL)
              </span>
              <input
                type="text"
                value={walletLabel}
                onChange={(e) => setWalletLabel(e.target.value)}
                placeholder="e.g. My Binance USDT"
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
              />
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block w-full min-w-0">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
              PAYOUT WALLET ADDRESS
            </span>
            <input
              type="text"
              value={payoutAddress}
              onChange={(e) => setPayoutAddress(e.target.value)}
              placeholder="Enter your wallet address"
              aria-invalid={payoutAddress.length < 1}
              className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
            />
          </label>
        </div>

        {initialized && !payoutNetwork && !payoutAddress && !message && !error && (
          <p className="text-[10px] text-faint italic">
            No saved payout wallet yet. Save one below to pre-fill withdrawal requests.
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
            disabled={pending || !payoutNetwork || payoutAddress.length < 1}
            className="btn btn-primary w-full !py-2.5 text-xs disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save payout wallet"}
          </button>
      </form>
    </div>
  );
}
