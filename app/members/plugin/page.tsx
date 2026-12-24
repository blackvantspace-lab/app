import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { requireUser } from "@/lib/auth/session";
import { BVSMART_COMPLIANCE_NOTE, DISCLAIMER_TEXT } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";
import { PluginSessionPanel } from "@/components/members/PluginSessionPanel";

export const metadata: Metadata = { title: "BVsmart Plug-in" };

export default async function MemberPluginPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: wallet }, { data: sessions }, { data: platformSettings }] = await Promise.all([
    supabase
      .from("wallets")
      .select("balance_credits")
      .eq("user_id", user.id)
      .eq("wallet_type", "plugin")
      .maybeSingle(),
    supabase
      .from("plugin_sessions")
      .select("id, status, strategy, risk_pct, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("platform_settings")
      .select("plugin_min_balance_credits, plugin_pause_balance_credits, plug_in_activation_bv_per_week, plug_in_per_trade_bv, plug_in_profit_share_pct")
      .eq("id", 1)
      .maybeSingle(),
  ]);
  const balance = Number(wallet?.balance_credits ?? 0);
  const minBalance = Number(platformSettings?.plugin_min_balance_credits ?? 500);
  const pauseBalance = Number(platformSettings?.plugin_pause_balance_credits ?? 300);
  const activationFee = Number(platformSettings?.plug_in_activation_bv_per_week ?? 50);
  const perTradeFee = Number(platformSettings?.plug_in_per_trade_bv ?? 5);
  const profitSharePct = Number(platformSettings?.plug_in_profit_share_pct ?? 15);
  const sessionRows = (sessions ?? []).map((s) => ({
    id: Number(s.id),
    status: String(s.status),
    strategy: String(s.strategy),
    riskPct: Number(s.risk_pct),
    createdAt: String(s.created_at),
  }));

  const netProfitExample = 10; // $10 profit on a $100 → $110 position
  const profitShareCost = (netProfitExample * (profitSharePct / 100)) * 100; // in BVcredit

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "BVsmart Plug-in" }]} />
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">BVsmart Products</p>
          <span className="rounded-full border border-bronze/35 bg-bronze/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-bronze-2">
            Early Access · Beta
          </span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">BVsmart Plug-in</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Early Access / Beta broker plug-in for paper and live workflows. Automated execution runs through your
          own broker API. Fees are charged in BVcredit from the BVsmart Plug-in Wallet: a session activation fee of{" "}
          {activationFee} BVcredit per week, {perTradeFee} BVcredit per automated trade, and a {profitSharePct.toFixed(0)}%
          profit-share bonus on net profits (only when the trade closes profitable).
        </p>
      </div>

      {/* Pricing summary cards */}
      <div className="grid w-full max-w-full min-w-0 gap-4 lg:grid-cols-3">
        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
          <p className="label">BVsmart Plug-in Wallet</p>
          <p className="mt-3 font-display text-3xl font-bold text-mint">
            {balance.toLocaleString()} <span className="text-base text-muted">BVcredit</span>
          </p>
          <p className="mt-1 text-xs text-faint">≈ ${(balance / 100).toFixed(2)} USD</p>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Session activation requires at least {minBalance.toLocaleString()} BVcredit ($
            {(minBalance / 100).toFixed(2)}). Sessions are auto-paused below{" "}
            {pauseBalance.toLocaleString()} BVcredit.
          </p>
          <Link href="/members/wallet" className="mt-4 inline-flex text-xs font-semibold text-mint hover:text-white">
            Transfer from Main Wallet →
          </Link>
        </div>

        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5 lg:col-span-2">
          <p className="label">Hybrid pricing — all fees in BVcredit</p>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
            <li className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0 text-mint">•</span>
              <span className="text-fg">Session activation:</span>{" "}
              {activationFee.toLocaleString()} BVcredit / week (charged once when you start a session)
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0 text-mint">•</span>
              <span className="text-fg">Per automated trade:</span>{" "}
              {perTradeFee.toLocaleString()} BVcredit per order (deducted on every trade)
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0 text-mint">•</span>
              <span className="text-fg">Profit share bonus:</span>{" "}
              {profitSharePct.toFixed(0)}% of net profit, only when a trade closes profitable
            </li>
          </ul>
          <p className="mt-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs leading-relaxed text-amber-200">
            Example: $100 position → $110 exit = $10 profit. Costs: {perTradeFee} BV (trade fee) +{" "}
            {profitSharePct}% × $10 profit = ${(netProfitExample * (profitSharePct / 100)).toFixed(2)} (
            {profitShareCost.toLocaleString()} BV). You net $8.50 before session activation. Session activation{" "}
            {activationFee} BVcredit / week.
          </p>
        </div>
      </div>

      {balance < pauseBalance && (
        <div className="w-full max-w-full min-w-0 break-words rounded-2xl border border-amber-400/30 bg-amber-400/[0.06] p-4 text-sm leading-relaxed text-amber-200 sm:p-5">
          <p className="font-semibold text-fg">Sessions auto-paused</p>
          <p className="mt-1 text-xs">
            Your Plug-in Wallet balance ({balance.toLocaleString()} BVcredit) is below the{" "}
            {pauseBalance.toLocaleString()} BVcredit floor. Plug-in sessions are paused. Transfer BVcredit from
            your Main Wallet or request a top-up to resume.{" "}
            <Link href="/members/wallet" className="font-medium text-mint hover:underline">
              Open Wallet &amp; Transfers →
            </Link>
          </p>
        </div>
      )}

      <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <PluginSessionPanel
          balance={balance}
          sessions={sessionRows}
          minBalance={minBalance}
          pauseBalance={pauseBalance}
          activationFee={activationFee}
        />
      </section>

      <div className="w-full max-w-full min-w-0 break-words rounded-2xl border border-amber-400/20 bg-amber-400/[0.04] p-4 text-xs leading-relaxed text-muted sm:p-5">
        <p className="font-medium text-fg">Eligibility &amp; risk notice</p>
        <p className="mt-1">{BVSMART_COMPLIANCE_NOTE}</p>
        <p className="mt-2"><span className="font-semibold text-fg">Disclaimer:</span> {DISCLAIMER_TEXT}</p>
      </div>
    </div>
  );
}
