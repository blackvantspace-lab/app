import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { requireUser } from "@/lib/auth/session";
import { BVSMART_COMPLIANCE_NOTE, DISCLAIMER_TEXT } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { ManagedWithdrawalForm } from "@/components/members/ManagedWithdrawalForm";

export const metadata: Metadata = { title: "BVsmart Trading" };

export default async function MemberTradingPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: wallet }, { data: account }, { data: withdrawals }] = await Promise.all([
    supabase
      .from("wallets")
      .select("balance_credits")
      .eq("user_id", user.id)
      .eq("wallet_type", "trading")
      .maybeSingle(),
    supabase
      .from("managed_accounts")
      .select("principal_credits, platform_share_pct, status")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("managed_withdrawals")
      .select("id, amount_credits, status, ref, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  const balance = Number(wallet?.balance_credits ?? 0);
  const withdrawalRows = withdrawals ?? [];

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "BVsmart Trading" }]} />
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">BVsmart Products</p>
          <span className="rounded-full border border-bronze/35 bg-bronze/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-bronze-2">
            Early Access · Managed Pilot
          </span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">BVsmart Trading</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Early Access / Managed Pilot with an admin-defined profit-share percentage (default 30% platform / 70%
          member). Principal, profit share and PnL history are tracked in BVcredit and recorded manually by the
          admin team. There is no guarantee of principal.
        </p>
        <div className="mt-4 max-w-2xl rounded-xl border border-amber-400/25 bg-amber-400/[0.05] px-4 py-3 text-xs leading-relaxed text-muted">
          <span className="font-semibold text-fg">Withdrawals:</span> only the BVsmart Trading Wallet supports
          withdrawal requests (principal / profit), via managed_withdrawals with manual admin approval. BVcredit in
          your Main, Analysis and Plug-in wallets is non-withdrawable.
        </div>
      </div>

      <div className="grid w-full max-w-full min-w-0 gap-4 md:grid-cols-3">
        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
          <p className="label">BVsmart Trading Wallet</p>
          <p className="mt-3 font-display text-3xl font-bold text-mint">
            {balance.toLocaleString()} <span className="text-base text-muted">BVcredit</span>
          </p>
          <p className="mt-1 text-xs text-faint">≈ ${(balance / 100).toFixed(2)} USD</p>
          <Link href="/members/wallet" className="mt-4 inline-flex text-xs font-semibold text-mint hover:text-white">
            Transfer from Main Wallet →
          </Link>
        </div>
        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
          <p className="label">Managed account</p>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="shrink-0 text-muted">Principal</dt>
              <dd className="font-medium text-fg">{Number(account?.principal_credits ?? 0).toLocaleString()} BVcredit</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted">Profit share</dt>
              <dd className="font-medium text-fg">{Number(account?.platform_share_pct ?? 30)}%</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted">Status</dt>
              <dd className="font-medium text-mint capitalize">{String(account?.status ?? "active")}</dd>
            </div>
          </dl>
        </div>
        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
          <p className="label">How it works</p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Profit share is set by an administrator and applied to net managed PnL. PnL is recorded manually by the
            BlackVant admin team during the managed pilot. There is no guarantee of principal. Withdrawals are
            reviewed and processed manually by the admin team.
          </p>
        </div>
      </div>

      <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-2">
        <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Withdrawal (Managed Pilot)</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Request withdrawal</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Principal and profit withdrawals are only possible from the BVsmart Trading Wallet. Every request is
            reviewed and processed manually by an admin.
          </p>
          <div className="mt-5 w-full min-w-0 max-w-md">
            <ManagedWithdrawalForm />
          </div>
        </section>

        <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">History</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Recent withdrawal requests</h2>
          {withdrawalRows.length === 0 ? (
            <p className="mt-5 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center text-sm text-muted sm:p-6">
              No withdrawal requests yet.
            </p>
          ) : (
            <div className="mt-5 space-y-2">
              {withdrawalRows.map((r) => (
                <div
                  key={String(r.id)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white/[0.02] px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-fg">
                      #{String(r.id)} · {Number(r.amount_credits).toLocaleString()} BVcredit
                    </p>
                    <p className="mt-0.5 text-[11px] text-faint">
                      {new Date(String(r.created_at)).toLocaleString()}
                      {r.ref ? ` · ${String(r.ref)}` : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      String(r.status) === "paid"
                        ? "border-mint/30 bg-mint/10 text-mint"
                        : String(r.status) === "rejected"
                          ? "border-bear/30 bg-bear/10 text-[#ff9aaa]"
                          : "border-amber-400/30 bg-amber-400/10 text-amber-200"
                    }`}
                  >
                    {String(r.status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="w-full max-w-full min-w-0 break-words rounded-2xl border border-amber-400/20 bg-amber-400/[0.04] p-4 text-xs leading-relaxed text-muted sm:p-5">
        <p className="font-medium text-fg">Eligibility &amp; risk notice</p>
        <p className="mt-1">{BVSMART_COMPLIANCE_NOTE}</p>
        <p className="mt-2"><span className="font-semibold text-fg">Disclaimer:</span> {DISCLAIMER_TEXT}</p>
      </div>
    </div>
  );
}
