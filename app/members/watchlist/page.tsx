import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";
import { WatchlistManager } from "@/components/members/WatchlistManager";
import { removeFromWatchlist } from "@/lib/members/actions";

export const metadata: Metadata = { title: "Watchlist" };

export default async function WatchlistPage() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("watchlist")
    .select("id, symbol, market, notes, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Watchlist" }]} />
      <div>
        <p className="eyebrow">Members Area</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Watchlist</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Track the instruments you care about. Save symbols here for quick access from your terminal.
        </p>
      </div>

      <WatchlistManager />

      <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="label">Your symbols</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Saved watchlist</h2>
          </div>
          <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            {(items ?? []).length} symbol(s)
          </span>
        </div>

        {(items ?? []).length === 0 ? (
          <div className="mt-6 w-full max-w-full break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center sm:p-8">
            <p className="text-sm font-medium text-fg">No symbols yet</p>
            <p className="mt-2 text-sm text-muted">Add a symbol above to start building your watchlist.</p>
          </div>
        ) : (
          <><p className="mt-5 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
          <div className="mt-2 w-full max-w-full overflow-x-auto sm:mt-5">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                  <th className="pb-3 pr-4 font-semibold">Symbol</th>
                  <th className="pb-3 pr-4 font-semibold">Market</th>
                  <th className="pb-3 pr-4 font-semibold">Note</th>
                  <th className="pb-3 pr-4 font-semibold">Added</th>
                  <th className="pb-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(items ?? []).map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4">
                      <Link href={`/markets/${encodeURIComponent(item.symbol)}`} className="font-semibold text-white hover:text-mint">
                        {item.symbol}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-muted capitalize">{item.market ?? "—"}</td>
                    <td className="max-w-[200px] break-words py-3 pr-4 text-muted">{item.notes ?? "—"}</td>
                    <td className="py-3 pr-4 text-faint whitespace-nowrap">{new Date(item.created_at).toLocaleDateString()}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <Link href={`/markets/${encodeURIComponent(item.symbol)}`} className="inline-flex min-h-[40px] items-center px-1 text-xs font-medium text-mint hover:underline">
                          Open
                        </Link>
                        <form action={removeFromWatchlist}>
                          <input type="hidden" name="id" value={item.id} />
                          <button type="submit" className="inline-flex min-h-[40px] items-center px-1 text-xs text-muted hover:text-bear">Remove</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div></>
        )}
      </div>
    </div>
  );
}
