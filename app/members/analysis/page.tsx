import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { DISCLAIMER_TEXT } from "@/lib/seo";

export const metadata: Metadata = { title: "BVsmart Analysis" };

export default async function MemberAnalysisPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: wallet } = await supabase
    .from("wallets")
    .select("balance_credits")
    .eq("user_id", user.id)
    .eq("wallet_type", "analysis")
    .maybeSingle();
  const balance = Number(wallet?.balance_credits ?? 0);

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "BVsmart Analysis" }]} />
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">BVsmart Products</p>
          <span className="rounded-full border border-mint/30 bg-mint/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-mint">
            Live · PAYG
          </span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">BVsmart Analysis</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Live PAYG market intelligence in BVcredit (1 USD = 100 BVcredit): AI Analyst messages, screener exports
          and saved analysis, with no subscription required.
        </p>
      </div>
      <div className="grid w-full max-w-full min-w-0 gap-4 md:grid-cols-3">
        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
          <p className="label">BVsmart Analysis Wallet</p>
          <p className="mt-3 font-display text-3xl font-bold text-mint">
            {balance.toLocaleString()} <span className="text-base text-muted">BVcredit</span>
          </p>
          <p className="mt-1 text-xs text-faint">≈ ${(balance / 100).toFixed(2)} USD</p>
          <Link href="/members/wallet" className="mt-4 inline-flex text-xs font-semibold text-mint hover:text-white">
            Transfer from Main Wallet →
          </Link>
        </div>
        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5 md:col-span-2">
          <p className="label">PAYG features</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li className="flex flex-wrap justify-between gap-2"><span>AI Analyst message</span><span className="font-semibold text-fg">5 BVcredit</span></li>
            <li className="flex flex-wrap justify-between gap-2"><span>Screener Export</span><span className="font-semibold text-fg">10 BVcredit</span></li>
            <li className="flex flex-wrap justify-between gap-2"><span>Save Analysis</span><span className="font-semibold text-fg">2 BVcredit</span></li>
          </ul>
          <Link href="/members/ai-analyst" className="btn btn-primary mt-5 min-h-[44px] w-full !py-2.5 sm:w-auto">
            Open AI Analyst
          </Link>
          <p className="mt-4 text-xs leading-relaxed text-faint">
            {DISCLAIMER_TEXT}
          </p>
        </div>
      </div>
    </div>
  );
}
