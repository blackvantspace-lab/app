import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";
import { SpotlightCard } from "@/components/ui/motion/SpotlightCard";
import { TopupForm } from "@/components/members/TopupForm";
import { TransferBetweenWallets } from "@/components/members/TransferBetweenWallets";
import { BonusWithdrawalForm } from "@/components/members/BonusWithdrawalForm";
import { P2PTransferForm } from "@/components/members/P2PTransferForm";

export const metadata: Metadata = { title: "Wallet & Transfers" };

const WALLET_DEFS = [
  { key: "main", name: "Main Wallet", note: "Top-ups, referral commissions and transfers. BVcredit is non-withdrawable." },
  { key: "analysis", name: "BVsmart Analysis Wallet", note: "Live PAYG BVcredit for AI Analyst, screener export and saved analysis." },
  { key: "plugin", name: "BVsmart Plug-in Wallet", note: "Early Access / Beta wallet for plug-in session activation, per-trade fees and profit-share bonuses." },
  { key: "trading", name: "BVsmart Trading Wallet", note: "Early Access / Managed Pilot principal and profit-share PnL. Eligible for withdrawal requests, subject to manual admin approval." },
  { key: "bonus", name: "Bonus Wallet", note: "Withdrawable referral commissions, profit-share bonuses and rewards. Eligible for withdrawal requests." },
] as const;

export default async function WalletPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const [{ data: wallets }, { data: orders }, { data: platformSettings }, { data: withdrawals }] =
    await Promise.all([
      supabase
        .from("wallets")
        .select("wallet_type, balance_credits, currency, updated_at")
        .eq("user_id", user.id),
      supabase
        .from("topup_orders")
        .select("id, usd_amount, amount_money, credits_amount, currency, credits, status, provider, method, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase.from("platform_settings").select("min_topup_usd").eq("id", 1).maybeSingle(),
      supabase
        .from("bonus_withdrawals")
        .select("id, amount_credits, status, payout_method, payout_address, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const minTopupUsd = Number(platformSettings?.min_topup_usd ?? 1);

  const balances = new Map<string, number>();
  for (const w of wallets ?? []) balances.set(String(w.wallet_type), Number(w.balance_credits ?? 0));
  const mainWallet = (wallets ?? []).find((w) => w.wallet_type === "main");
  const balance = Number(mainWallet?.balance_credits ?? 0);
  const currency = mainWallet?.currency ?? "USD";

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Wallet & Transfers" }]} />
      <div>
        <p className="eyebrow">Members Area</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Wallet &amp; Transfers</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Manage your BVcredit wallets. <strong className="text-fg">1 USD = 100 BVcredit.</strong> Transfer between your
          five wallets and request top-ups (minimum $1.00 USD = 100 BVcredit). Crypto top-ups are processed
          automatically via NOWPayments (network &amp; processing fees paid by the sender).
        </p>
        <div className="mt-4 max-w-2xl rounded-xl border border-amber-400/25 bg-amber-400/[0.05] px-4 py-3 text-xs leading-relaxed text-muted">
          <span className="font-semibold text-fg">BVcredit is non-withdrawable.</span> BVcredit in your Main,
          Analysis and Plug-in wallets is internal usage credit and cannot be converted to cash or crypto. Only the{" "}
          <span className="text-fg">BVsmart Trading Wallet</span> and{" "}
          <span className="text-fg">Bonus Wallet</span> are eligible for withdrawal requests, subject to manual admin approval.{" "}
          <Link href="/members/trading" className="font-medium text-mint hover:underline">
            Trading withdrawal details →
          </Link>
        </div>
      </div>

      <div className="grid w-full max-w-full min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {WALLET_DEFS.map((wallet) => {
          const bal = balances.get(wallet.key) ?? 0;
          return (
            <SpotlightCard key={wallet.key} className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
              <p className="label">{wallet.name}</p>
              <p className="mt-3 font-display text-2xl font-bold text-white">
                {bal.toLocaleString()} <span className="text-sm font-medium text-muted">BVcredit</span>
              </p>
              <p className="mt-1 text-xs text-faint">≈ ${(bal / 100).toFixed(2)} USD</p>
              <p className="mt-2 text-xs leading-relaxed text-muted">{wallet.note}</p>
              {wallet.key === "plugin" && (
                <Link href="/members/plugin" className="mt-3 inline-flex text-xs font-semibold text-mint hover:text-white">
                  Plug-in details →
                </Link>
              )}
              {wallet.key === "trading" && (
                <>
                  <Link href="#transfer-bvcredit?from=trading" className="mt-1 inline-flex text-[10px] font-semibold text-amber-200 hover:text-white underline underline-offset-2">
                    Transfer to Main →
                  </Link>
                  <Link href="#transfer-bvcredit?from=trading&to=bonus" className="mt-1.5 inline-flex text-[10px] font-semibold text-amber-200 hover:text-white underline underline-offset-2">
                    Transfer to Bonus →
                  </Link>
                  <Link href="/members/trading" className="mt-1.5 inline-flex text-xs font-semibold text-mint hover:text-white">
                    Trading details →
                  </Link>
                </>
              )}
              {wallet.key === "analysis" && (
                <Link href="/members/ai-analyst" className="mt-3 inline-flex text-xs font-semibold text-mint hover:text-white">
                  BVsmart Analysis →
                </Link>
              )}
              {wallet.key === "bonus" && (
                <>
                  <Link href="#transfer-bvcredit?from=bonus" className="mt-1 inline-flex text-[10px] font-semibold text-amber-200 hover:text-white underline underline-offset-2">
                    Transfer to Main →
                  </Link>
                  <Link href="#bonus-withdrawal" className="mt-1.5 inline-flex text-xs font-semibold text-mint hover:text-white">
                    Request withdrawal →
                  </Link>
                </>
              )}
            </SpotlightCard>
          );
        })}
      </div>

      <TransferBetweenWallets
        wallets={WALLET_DEFS.map((w) => ({
          key: w.key,
          name: w.name,
          balance: balances.get(w.key) ?? 0,
        }))}
      />

      <BonusWithdrawalForm
        bonusBalance={balances.get("bonus") ?? 0}
        withdrawals={withdrawals ?? []}
      />

      <P2PTransferForm mainBalance={balance} />

      <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-3">
        <SpotlightCard className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl border-mint/15 bg-gradient-to-b from-mint/[0.07] to-transparent p-4 sm:p-6 lg:col-span-1">
          <p className="label text-mint">Main Wallet balance</p>
          <p className="mt-3 font-display text-4xl font-bold tracking-tight text-white">
            {balance.toFixed(2)} <span className="text-lg font-medium text-muted">BVcredit</span>
          </p>
          <p className="mt-3 text-sm text-muted">Currency: {currency}. Wallet balance is managed server-side only.</p>
          <div className="mt-6 rounded-xl border border-line bg-ink/40 p-4">
            <p className="text-sm font-medium text-fg">Top up BVcredit</p>
            <p className="mt-1 text-xs leading-relaxed text-faint">
              {`Minimum top-up: ${new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD",
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }).format(minTopupUsd)} USD = ${(minTopupUsd * 100).toLocaleString()} BVcredit.`}
              <br />
              Crypto payments are processed automatically via NOWPayments (network &amp; processing fees paid by the sender).
            </p>
            <TopupForm minUsd={minTopupUsd} />
          </div>
        </SpotlightCard>

        <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="label">Top-up orders</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">Recent top-ups</h2>
            </div>
            <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
              {(orders ?? []).length} record(s)
            </span>
          </div>

          {(orders ?? []).length === 0 ? (
            <div className="mt-6 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center sm:p-8">
              <p className="text-sm font-medium text-fg">No top-ups yet</p>
              <p className="mt-2 text-sm text-muted">Your top-up history will appear here once you request a top-up.</p>
            </div>
          ) : (
            <><p className="mt-5 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
            <div className="mt-2 w-full max-w-full overflow-x-auto sm:mt-5">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                    <th className="pb-3 pr-4 font-semibold">Date</th>
                    <th className="pb-3 pr-4 font-semibold">Amount</th>
                    <th className="pb-3 pr-4 font-semibold">Credits</th>
                    <th className="pb-3 pr-4 font-semibold">Status</th>
                    <th className="pb-3 font-semibold">Provider</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(orders ?? []).map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 pr-4 break-words text-muted">{new Date(o.created_at).toLocaleString()}</td>
                      <td className="py-3 pr-4 text-fg">
                        {Number(o.usd_amount ?? o.amount_money ?? 0).toFixed(2)} {o.currency}
                      </td>
                      <td className="py-3 pr-4 text-mint">
                        {Number(o.credits_amount ?? o.credits ?? 0).toFixed(0)}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full border border-line bg-white/[0.04] px-2 py-0.5 text-xs text-muted">{o.status}</span>
                      </td>
                      <td className="py-3 text-muted">{o.provider ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div></>
          )}
        </div>
      </div>
    </div>
  );
}
