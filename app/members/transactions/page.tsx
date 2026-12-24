import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Transaction History" };

function fmtCredits(n: number) {
  const v = Number(n);
  const sign = v > 0 ? "+" : "";
  return `${sign}${v.toFixed(2)}`;
}

const KIND_LABELS: Record<string, string> = {
  topup: "Top-up",
  transfer_in: "Transfer in",
  transfer_out: "Transfer out",
  ai_usage: "AI usage",
  plugin_fee: "Plug-in fee",
  trading_pnl: "Trading PnL",
  refund: "Refund",
  adjustment: "Adjustment",
  withdrawal: "Withdrawal",
  affiliate_commission: "Affiliate commission",
  feature_debit: "Feature charge",
};

export default async function TransactionsPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: ledger, error } = await supabase
    .from("wallet_ledger")
    .select("id, amount_credits, balance_after, kind, ref_type, ref_id, note, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Transaction History" }]} />
      <div>
        <p className="eyebrow">Members Area</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Transaction History</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Your credit ledger. Credits added (top-ups) and used (features) will appear here. Wallet changes are recorded server-side only.
        </p>
      </div>

      <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="label">Ledger</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Credit movements</h2>
          </div>
          <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            {(ledger ?? []).length} record(s)
          </span>
        </div>

        {error ? (
          <div className="mt-5 w-full max-w-full break-words rounded-xl border border-bear/30 bg-bear/10 px-4 py-3 text-sm text-[#ff9aaa]">
            Could not load transactions: {error.message}
          </div>
        ) : (ledger ?? []).length === 0 ? (
          <div className="mt-6 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center sm:p-8">
            <p className="text-sm font-medium text-fg">No transactions yet</p>
            <p className="mt-2 text-sm text-muted">
              When you top up BVcredit or use paid features, entries will show here.
            </p>
            <Link href="/members/wallet" className="btn btn-primary mt-4 min-h-[44px] !py-2.5">
              Open Wallet &amp; Transfers
            </Link>
          </div>
        ) : (
          <><p className="mt-5 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
          <div className="mt-2 w-full max-w-full overflow-x-auto sm:mt-5">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                  <th className="pb-3 pr-4 font-semibold">Date</th>
                  <th className="pb-3 pr-4 font-semibold">Type</th>
                  <th className="pb-3 pr-4 font-semibold">Note</th>
                  <th className="pb-3 pr-4 font-semibold">Amount</th>
                  <th className="pb-3 font-semibold">Balance after</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(ledger ?? []).map((row) => {
                  const amt = Number(row.amount_credits);
                  const positive = amt >= 0;
                  return (
                    <tr key={row.id}>
                      <td className="py-3 pr-4 text-muted whitespace-nowrap">{new Date(row.created_at).toLocaleString()}</td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full border border-line bg-white/[0.04] px-2 py-0.5 text-xs text-muted">
                          {KIND_LABELS[String(row.kind)] ?? String(row.kind).replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="max-w-[220px] break-words py-3 pr-4 text-muted">
                        {row.note || (row.ref_type ? `${row.ref_type}${row.ref_id ? ` #${row.ref_id}` : ""}` : "—")}
                      </td>
                      <td className={`py-3 pr-4 font-medium ${positive ? "text-mint" : "text-[#ff9aaa]"}`}>
                        {fmtCredits(amt)}
                      </td>
                      <td className="py-3 text-fg">
                        {row.balance_after == null ? "—" : Number(row.balance_after).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div></>
        )}
      </div>
    </div>
  );
}
