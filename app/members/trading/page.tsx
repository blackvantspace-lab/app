import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { requireUser } from "@/lib/auth/session";
import { BVSMART_COMPLIANCE_NOTE, DISCLAIMER_TEXT } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "BVsmart Trading" };

export default async function MemberTradingPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: wallet }, { data: account }] = await Promise.all([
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
  ]);
  const balance = Number(wallet?.balance_credits ?? 0);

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
          Early Access / Managed Pilot with an admin-defined profit-share percentage. Principal, profit share and PnL
          history are tracked in BVcredit.
        </p>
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
            Profit share is set by an administrator and applied to net managed PnL. Performance history and withdrawals
            are reviewed manually by the BlackVant admin team during the managed pilot.
          </p>
        </div>
      </div>

      <div className="w-full max-w-full min-w-0 break-words rounded-2xl border border-amber-400/20 bg-amber-400/[0.04] p-4 text-xs leading-relaxed text-muted sm:p-5">
        <p className="font-medium text-fg">Eligibility &amp; risk notice</p>
        <p className="mt-1">{BVSMART_COMPLIANCE_NOTE}</p>
        <p className="mt-2"><span className="font-semibold text-fg">Disclaimer:</span> {DISCLAIMER_TEXT}</p>
      </div>
    </div>
  );
}
