import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";
import { SaveAnalysisForm } from "@/components/members/SaveAnalysisForm";
import { deleteSavedAnalysis } from "@/lib/members/actions";
import { getAnalysisBalance, getFeatureCost } from "@/lib/monetization";

export const metadata: Metadata = { title: "Saved Analysis" };

export default async function SavedAnalysisPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data: items }, balance, saveCost, screenerFullCost] = await Promise.all([
    supabase
      .from("saved_analysis")
      .select("id, symbol, timeframe, signal, score, title, payload, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    getAnalysisBalance(supabase, user.id),
    getFeatureCost(supabase, "save_analysis"),
    getFeatureCost(supabase, "screener_full"),
  ]);

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Saved Analysis" }]} />
      <div>
        <p className="eyebrow">Members Area</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Saved Analysis</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Keep your important setups and notes. Saved items are private to your account. Each save is charged in
          BVcredit from your BVsmart Analysis Wallet.
        </p>
      </div>

      <SaveAnalysisForm cost={saveCost} balance={balance} canPrefill={balance >= screenerFullCost} />

      <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="label">Your saved items</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Analysis snapshots</h2>
          </div>
          <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            {(items ?? []).length} item(s)
          </span>
        </div>

        {(items ?? []).length === 0 ? (
          <div className="mt-6 w-full max-w-full break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center sm:p-8">
            <p className="text-sm font-medium text-fg">No saved analysis yet</p>
            <p className="mt-2 text-sm text-muted">Save a snapshot above to keep track of a setup or idea.</p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {(items ?? []).map((item) => {
              const notes = typeof (item.payload as { notes?: unknown } | null)?.notes === "string"
                ? ((item.payload as { notes?: string }).notes as string)
                : null;
              return (
                <div key={item.id} className="w-full max-w-full min-w-0 break-words rounded-xl border border-line bg-white/[0.02] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/markets/${encodeURIComponent(item.symbol)}`} className="font-display text-base font-semibold text-white hover:text-mint">
                          {item.symbol}
                        </Link>
                        <span className="rounded-full border border-line bg-white/[0.04] px-2 py-0.5 text-[11px] text-muted">{item.timeframe}</span>
                        {item.signal && (
                          <span className="rounded-full border border-mint/20 bg-mint/10 px-2 py-0.5 text-[11px] font-medium text-mint">{item.signal}</span>
                        )}
                        {item.score != null && (
                          <span className="text-xs text-faint">Score {Number(item.score).toFixed(2)}</span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-fg">{item.title || "Saved analysis"}</p>
                      {notes && <p className="mt-2 text-sm leading-relaxed text-muted">{notes}</p>}
                      <p className="mt-2 text-xs text-faint">{new Date(item.created_at).toLocaleString()}</p>
                    </div>
                    <form action={deleteSavedAnalysis}>
                      <input type="hidden" name="id" value={item.id} />
                      <button type="submit" className="inline-flex min-h-[40px] items-center rounded-lg px-3 py-1.5 text-xs text-muted hover:bg-white/[0.04] hover:text-bear">
                        Delete
                      </button>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
