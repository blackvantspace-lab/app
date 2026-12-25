"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type P2PTransferResponse = {
  ok?: boolean;
  transferId?: number | null;
  sender_balance?: number | null;
  recipient_balance?: number | null;
  idempotent_replay?: boolean;
  recipient_email_masked?: string | null;
  amount_credits?: number | null;
  error?: string;
  message?: string;
};

/**
 * Member-to-Member (P2P) Transfer.
 * Sends BVcredit from the sender's Main Wallet to a recipient's Main Wallet
 * using the recipient's email address.
 * Calls POST /api/wallet/transfer-member (atomic server-side RPC).
 */
export function P2PTransferForm({ mainBalance }: { mainBalance: number }) {
  const router = useRouter();
  const [recipientEmail, setRecipientEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const amountNum = Number(amount);
  const usdPreview = Number.isFinite(amountNum) ? (amountNum / 100).toFixed(2) : "0.00";
  const belowMinimum = amount.trim() !== "" && (!Number.isFinite(amountNum) || amountNum < 1);
  const exceedsBalance = Number.isFinite(amountNum) && amountNum > mainBalance;
  const emailInvalid = recipientEmail.trim() !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail);
  const emailsDontMatch = confirmEmail.trim() !== "" && confirmEmail.trim() !== recipientEmail.trim();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      setError("Enter a valid recipient email address.");
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum < 1 || !Number.isInteger(amountNum)) {
      setError("Enter a valid BVcredit amount (whole number >= 1).");
      return;
    }
    if (amountNum > mainBalance) {
      setError("Insufficient Main Wallet balance.");
      return;
    }
    if (recipientEmail.toLowerCase().trim() === (typeof window !== "undefined" ? "" : "").toLowerCase()) {
      // Self-check handled server-side; keep client check minimal.
    }

    setConfirming(true);
  };

  const confirmSend = async () => {
    setConfirming(false);
    setError(null);
    setMessage(null);

    setPending(true);
    try {
      const res = await fetch("/api/wallet/transfer-member", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_email: recipientEmail.trim(),
          amount_credits: Math.round(amountNum),
          note: note.trim() || null,
        }),
      });
      const data = (await res.json()) as P2PTransferResponse;
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Transfer could not be completed. Please try again.");
        return;
      }
      setMessage(
        data.idempotent_replay
          ? "This transfer was already processed previously (idempotent replay)."
          : `BVcredit sent to ${data.recipient_email_masked ?? recipientEmail}.`,
      );
      setRecipientEmail("");
      setConfirmEmail("");
      setAmount("");
      setNote("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const setMax = () => {
    setAmount(String(Math.floor(mainBalance)));
  };

  return (
    <section id="p2p-transfer" className="mt-6">
      <div className="rounded-xl border border-line bg-ink/40 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <p className="label">Send to Another Member</p>
            <h2 className="mt-1 font-display text-lg font-semibold text-white">
              Member-to-Member Transfer
            </h2>
          </div>
          <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            Main Wallet → Member's Main Wallet
          </span>
        </div>

        <p className="text-xs text-faint mb-4">
          Transfers are sent from your Main Wallet to the recipient's Main Wallet.
          BVcredit sent to another member is non-withdrawable and non-reversible.
        </p>

        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-2">
            <label className="block w-full min-w-0">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                RECIPIENT EMAIL
              </span>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="member@example.com"
                aria-invalid={emailInvalid}
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
              />
              {emailInvalid && (
                <p className="mt-1 text-xs text-amber-200">
                  Enter a valid email address.
                </p>
              )}
            </label>
          </div>

          <div className="space-y-2">
            <label className="block w-full min-w-0">
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                CONFIRM RECIPIENT EMAIL
              </span>
              <input
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder="member@example.com"
                aria-invalid={emailsDontMatch || emailInvalid}
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
              />
              {emailsDontMatch && (
                <p className="mt-1 text-xs text-amber-200">
                  Emails do not match.
                </p>
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block w-full min-w-0">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                  AMOUNT (BVCREDIT)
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
                    disabled={pending || mainBalance < 1}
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
                    Exceeds Main Wallet balance ({mainBalance.toLocaleString()} BVcredit).
                  </p>
                )}
              </label>
            </div>
            <div className="space-y-2">
              <label className="block w-full min-w-0">
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                  NOTE (OPTIONAL)
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Referral bonus payment"
                  className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-xs"
                />
              </label>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-bear/30 bg-bear/10 px-3 py-2 text-xs text-[#ff9aaa]">{error}</p>
          )}
          {message && (
            <p className="rounded-xl border border-mint/25 bg-mint/[0.07] px-3 py-2 text-xs text-mint">{message}</p>
          )}

          {!confirming ? (
            <button
              type="submit"
              disabled={
                pending ||
                emailInvalid ||
                emailsDontMatch ||
                belowMinimum ||
                exceedsBalance ||
                amountNum < 1 ||
                recipientEmail.trim().length < 1
              }
              className="btn btn-primary w-full !py-2.5 text-xs disabled:opacity-60"
            >
              {pending ? "Sending…" : "Send BVcredit"}
            </button>
          ) : (
            <div className="rounded-xl border border-line bg-white/[0.03] p-4">
              <p className="text-sm font-medium text-fg mb-2">Confirm Transfer</p>
              <p className="text-xs text-faint mb-3">
                Send <strong>{Math.floor(amountNum).toLocaleString()} BVcredit</strong>
                (≈ ${usdPreview} USD) to:
              </p>
              <p className="text-sm font-semibold text-fg mb-3 break-all">
                {recipientEmail}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="flex-1 btn btn-outline !py-2.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmSend}
                  disabled={pending || emailInvalid || emailsDontMatch || belowMinimum || exceedsBalance || amountNum < 1 || recipientEmail.trim().length < 1}
                  className="flex-1 btn btn-primary !py-2.5 text-xs disabled:opacity-60"
                >
                  {pending ? "Sending…" : "Confirm & Send"}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
