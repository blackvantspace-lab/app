"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SpotlightCard } from "@/components/ui/motion/SpotlightCard";
import { TopupForm } from "@/components/members/TopupForm";
import { TransferBetweenWallets } from "@/components/members/TransferBetweenWallets";
import { BonusWithdrawalForm } from "@/components/members/BonusWithdrawalForm";
import { P2PTransferForm } from "@/components/members/P2PTransferForm";
import type { WalletBalance, TopupOrder, WithdrawalRecord, PlatformSettings } from "./wallet.types";

type WalletDef = {
  key: string;
  name: string;
  note: string;
  withdrawable: boolean;
};

type WalletPageProps = {
  wallets: WalletBalance[];
  orders: TopupOrder[];
  minTopupUsd: number;
  withdrawals: WithdrawalRecord[];
};

const WALLET_DEFS: WalletDef[] = [
  {
    key: "main",
    name: "Main Wallet",
    note: "Top-ups and internal/member transfers. BVcredit is non-withdrawable.",
    withdrawable: false,
  },
  {
    key: "analysis",
    name: "BVsmart Analysis Wallet",
    note: "Live PAYG BVcredit for AI Analyst, screener export and saved analysis.",
    withdrawable: false,
  },
  {
    key: "plugin",
    name: "BVsmart Plug-in Wallet",
    note: "Early Access / Beta wallet for plug-in session activation, per-trade fees and profit-share bonuses.",
    withdrawable: false,
  },
  {
    key: "trading",
    name: "BVsmart Trading Wallet",
    note: "Early Access / Managed Pilot principal and profit-share PnL. Eligible for withdrawal requests.",
    withdrawable: true,
  },
  {
    key: "bonus",
    name: "Bonus Wallet",
    note: "Withdrawable referral commissions, profit-share bonuses and rewards.",
    withdrawable: true,
  },
] as const;

type TabId = "top-up" | "transfer" | "send-member" | "withdraw";

const TABS: Record<TabId, { label: string; hint: string }> = {
  "top-up": { label: "Top up", hint: "Crypto via NOWPayments" },
  "transfer": { label: "Transfer", hint: "Between your wallets" },
  "send-member": { label: "Send to Member", hint: "P2P Main → Main" },
  "withdraw": { label: "Withdraw", hint: "Bonus Wallet payout" },
};

const TAB_ORDER: TabId[] = ["top-up", "transfer", "send-member", "withdraw"];

export default function WalletClient({
  wallets,
  orders,
  minTopupUsd,
  withdrawals,
}: WalletPageProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState<TabId>("top-up");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash.replace("#", "") as TabId;
    if (hash && TABS[hash as TabId]) {
      setActiveTab(hash);
    }
  }, []);

  const switchTab = (tab: TabId) => {
    setActiveTab(tab);
    router.push(`${pathname}#${tab}`, { scroll: false });
  };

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

      {/* 5 Wallet Cards */}
      <div className="grid w-full max-w-full min-w-0 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {WALLET_DEFS.map((wallet) => {
          const bal = balances.get(wallet.key) ?? 0;
          const isTrading = wallet.key === "trading";
          const isBonus = wallet.key === "bonus";
          const isMain = wallet.key === "main";
          const isAnalysis = wallet.key === "analysis";
          return (
            <SpotlightCard
              key={wallet.key}
              className={`card w-full max-w-full min-w-0 overflow-hidden p-3 sm:p-4 ${wallet.withdrawable ? "border-mint/15 bg-mint/[0.03]" : "border-line bg-ink/40"}`}
            >
              <div className="flex items-center justify-between mb-2">
                <p className="label text-xs">{wallet.name}</p>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                    wallet.withdrawable
                      ? "border-mint/50 bg-mint/[0.10] text-mint"
                      : "border-line-strong bg-white/[0.05] text-faint"
                  }`}
                >
                  {wallet.withdrawable ? "Withdrawable" : "Non-withdrawable"}
                </span>
              </div>
              <p className="mt-1 font-display text-xl font-bold text-white">
                {bal.toLocaleString()} <span className="text-sm font-medium text-muted">BVcredit</span>
              </p>
              <p className="mt-0.5 text-[10px] text-faint">≈ ${(bal / 100).toFixed(2)} USD</p>
              <p className="mt-2 text-[10px] leading-relaxed text-muted">{wallet.note}</p>

              {isTrading && (
                <div className="mt-3 flex flex-col gap-1.5">
                  <Link
                    href="#transfer"
                    onClick={() => switchTab("transfer")}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200 hover:text-white underline underline-offset-2"
                  >
                    Transfer to Main →
                  </Link>
                  <Link
                    href="#transfer"
                    onClick={() => switchTab("transfer")}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200 hover:text-white underline underline-offset-2"
                  >
                    Transfer to Bonus →
                  </Link>
                  <Link
                    href="/members/trading"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-mint hover:text-white"
                  >
                    Trading details →
                  </Link>
                </div>
              )}

              {isBonus && (
                <div className="mt-3 flex flex-col gap-1.5">
                  <Link
                    href="#transfer"
                    onClick={() => switchTab("transfer")}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200 hover:text-white underline underline-offset-2"
                  >
                    Transfer to Main →
                  </Link>
                  <Link
                    href="#withdraw"
                    onClick={() => switchTab("withdraw")}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-mint hover:text-white underline underline-offset-2"
                  >
                    Request withdrawal →
                  </Link>
                </div>
              )}

              {isMain && (
                <Link
                  href="#top-up"
                  onClick={() => switchTab("top-up")}
                  className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200 hover:text-white underline underline-offset-2"
                >
                  Top up →
                </Link>
              )}

              {isAnalysis && (
                <Link
                  href="/members/ai-analyst"
                  className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-mint hover:text-white"
                >
                  BVsmart Analysis →
                </Link>
              )}
            </SpotlightCard>
          );
        })}
      </div>

      {/* Action Tabs */}
      <div className="w-full max-w-full min-w-0">
        <div className="flex flex-wrap gap-1 mb-4">
          {TAB_ORDER.map((tabId) => {
            const isActive = activeTab === tabId;
            const tab = TABS[tabId];
            return (
              <button
                key={tabId}
                onClick={() => switchTab(tabId)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-semibold transition-colors ${
                  isActive
                    ? "bg-mint/20 border-mint/50 text-mint"
                    : "bg-white/[0.03] border-line text-faint hover:bg-white/[0.08]"
                }`}
              >
                {tab.label} <span className="text-[10px] opacity-60">{tab.hint}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {activeTab === "top-up" && (
          <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-3">
            <SpotlightCard
              className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl border-mint/15 bg-mint/[0.03] p-4 sm:p-6 lg:col-span-1"
            >
              <p className="label text-mint">Main Wallet balance</p>
              <p className="mt-3 font-display text-3xl font-bold tracking-tight text-white">
                {balance.toFixed(2)} <span className="text-lg font-medium text-muted">BVcredit</span>
              </p>
              <p className="mt-3 text-sm text-muted">Currency: {currency}. Wallet balance is managed server-side only.</p>
            </SpotlightCard>
            <div className="w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-line bg-ink/40 p-4 sm:p-6 lg:col-span-2">
              <TopupForm minUsd={minTopupUsd} />
            </div>
            <div className="w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-line bg-ink/40 p-4 sm:p-6 lg:col-span-3">
              <div className="mb-4">
                <p className="label">Top-up orders</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-white">Recent top-ups</h2>
              </div>
              {(orders ?? []).length === 0 ? (
                <div className="mt-6 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-6 text-center">
                  <p className="text-sm font-medium text-fg">No top-ups yet</p>
                  <p className="mt-2 text-sm text-muted">Your top-up history will appear here once you request a top-up.</p>
                </div>
              ) : (
                <div className="mt-4 w-full max-w-full overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-line text-[10px] uppercase tracking-[0.14em] text-faint">
                        <th className="pb-2 pr-3 font-semibold">Date</th>
                        <th className="pb-2 pr-3 font-semibold">Amount</th>
                        <th className="pb-2 pr-3 font-semibold">Credits</th>
                        <th className="pb-2 font-semibold">Status</th>
                        <th className="pb-2 font-semibold">Provider</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {(orders ?? []).map((o) => (
                        <tr key={o.id}>
                          <td className="py-2 pr-3 break-words text-[11px] text-muted">{new Date(o.created_at).toLocaleString()}</td>
                          <td className="py-2 pr-3 text-[11px] text-fg">{Number(o.usd_amount ?? o.amount_money ?? 0).toFixed(2)} {o.currency}</td>
                          <td className="py-2 pr-3 text-[11px] text-mint">{Number(o.credits_amount ?? o.credits ?? 0).toFixed(0)}</td>
                          <td className="py-2 pr-3">
                            <span className="rounded-full border border-line bg-white/[0.04] px-2 py-0.5 text-[10px] text-muted">{o.status}</span>
                          </td>
                          <td className="py-2 text-[11px] text-muted">{o.provider ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "transfer" && (
          <TransferBetweenWallets
            wallets={WALLET_DEFS.map((w) => ({
              key: w.key,
              name: w.name,
              balance: balances.get(w.key) ?? 0,
            }))}
          />
        )}

        {activeTab === "send-member" && (
          <P2PTransferForm mainBalance={balance} />
        )}

        {activeTab === "withdraw" && (
          <BonusWithdrawalForm
            bonusBalance={balances.get("bonus") ?? 0}
            withdrawals={withdrawals ?? []}
          />
        )}
      </div>
    </div>
  );
}
