import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { AiChat } from "@/components/AiChat";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getAnalysisBalance } from "@/lib/monetization";

export const metadata: Metadata = { title: "BVsmart Analysis" };

export default async function MembersAiAnalystPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const balance = await getAnalysisBalance(supabase, user.id);

  return (
    <div className="w-full max-w-full min-w-0 space-y-5">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "BVsmart Analysis" }]} />
      <div>
        <p className="eyebrow">BVsmart Analysis</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">BVsmart Analysis</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Ask BlackVant about any instrument, setup, or market condition. Each message costs 5 BVcredit from your
          BVsmart Analysis Wallet (refunded automatically if the AI call fails). Analysis is technical and for
          information only — not financial advice.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-faint">
          Analysis Wallet balance: <span className="font-semibold text-mint">{balance.toLocaleString()} BVcredit</span>
          {balance < 5 && (
            <>
              {" "}— below the 5 BVcredit message cost.{" "}
              <a href="/members/wallet" className="font-medium text-mint hover:underline">
                Transfer from Main Wallet →
              </a>
            </>
          )}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-faint">
          Analytical and educational software only. Not financial advice. Trading involves risk.
        </p>
      </div>
      <div className="min-h-[560px]">
        <AiChat needsCredits={balance < 5} balance={balance} />
      </div>
    </div>
  );
}