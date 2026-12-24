import type { Metadata } from "next";
import Link from "next/link";
import { displayName, getProfile, requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { SpotlightCard } from "@/components/ui/motion/SpotlightCard";
import { DISCLAIMER_TEXT } from "@/lib/seo";

export const metadata: Metadata = { title: "Overview" };

const WALLET_DEFS = [
  {
    key: "main",
    name: "Main Wallet",
    description: "Top-ups, referral rewards and transfers. BVcredit is non-withdrawable.",
    href: "/members/wallet",
    action: "Manage Main →",
    primary: true,
  },
  {
    key: "analisis",
    name: "BVsmart Analysis Wallet",
    description: "Live PAYG budget for AI Analyst, screener exports, and saved analysis.",
    href: "/members/analisis",
    action: "Open Analysis →",
    primary: false,
  },
  {
    key: "plugin",
    name: "BVsmart Plug-in Wallet",
    description: "Early Access / Beta wallet for plug-in session activation, per-trade fees and profit-share bonuses.",
    href: "/members/plugin",
    action: "Open Plug-in →",
    primary: false,
  },
  {
    key: "trading",
    name: "BVsmart Trading Wallet",
    description: "Early Access / Managed Pilot wallet for trading principal and profit-share PnL.",
    href: "/members/trading",
    action: "Open Trading →",
    primary: false,
  },
] as const;

const WALLET_LABELS: Record<string, string> = {
  main: "Main Wallet",
  analisis: "BVsmart Analysis",
  plugin: "BVsmart Plug-in",
  trading: "BVsmart Trading",
};

const ENTRY_LABELS: Record<string, string> = {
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

function entryLabel(entry: string): string {
  return ENTRY_LABELS[entry] ?? entry.replace(/_/g, " ");
}

export default async function MembersDashboardPage() {
  const user = await requireUser();
  const profile = await getProfile();
  const supabase = await createClient();

  const [{ data: wallets }, { data: recentTransactions }, { count: aiUsageCount }] = await Promise.all([
    supabase.from("wallets").select("wallet_type, balance_credits").eq("user_id", user.id),
    supabase
      .from("wallet_ledger")
      .select("id, wallet_type, entry_type, amount_credits, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);

  const balances = new Map<string, number>();
  for (const w of wallets ?? []) {
    balances.set(String(w.wallet_type), Number(w.balance_credits ?? 0));
  }

  const name = displayName(user, profile);
  const firstName = name.split(" ")[0] || "Member";
  const memberSince = new Date(profile?.created_at ?? user.created_at).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const emailVerified = !!user.email_confirmed_at;
  const profileComplete = Boolean(profile?.full_name?.trim());
  const hasAnalysisCredit = (balances.get("analisis") ?? 0) > 0;
  const triedAiAnalyst = (aiUsageCount ?? 0) > 0;
  const transactions = recentTransactions ?? [];

  const checklist = [
    {
      title: "Verify email",
      done: emailVerified,
      description: emailVerified ? "Your email address is verified." : "Confirm your email to secure your account.",
      href: "/members/profile",
      cta: "Review profile",
    },
    {
      title: "Complete profile",
      done: profileComplete,
      description: profileComplete ? "Your member profile has a display name." : "Add your name so your profile is complete.",
      href: "/members/profile",
      cta: "Edit profile",
    },
    {
      title: "Transfer to Analysis Wallet",
      done: hasAnalysisCredit,
      description: "Move BVcredit from your Main Wallet to the BVsmart Analysis Wallet.",
      href: "/members/wallet",
      cta: "Open wallets",
    },
    {
      title: "Try AI Analyst",
      done: triedAiAnalyst,
      description: "Ask the AI Analyst about any instrument to see the 7-factor read.",
      href: "/members/ai-analyst",
      cta: "Open AI Analyst",
    },
    {
      title: "Review risk disclaimer",
      done: false,
      description: DISCLAIMER_TEXT,
      href: "/pricing",
      cta: "Read disclaimer",
    },
  ];
  const completedCount = checklist.filter((item) => item.done).length;

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      {/* Welcome hero */}
      <div className="relative w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-panel via-panel to-mint/[0.06] p-4 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-mint/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <p className="eyebrow">Members Area</p>
            <h1 className="mt-3 break-words font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Welcome back, <span className="text-gradient">{firstName}</span>.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Track markets, manage your BVcredit wallets and open your BVsmart tools from one workspace.{" "}
              <strong className="text-fg">1 USD = 100 BVcredit.</strong>
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto xl:justify-end">
            <Link
              href="/terminal"
              className="btn btn-primary min-h-[44px] w-full justify-center !py-2.5 sm:w-auto"
            >
              Open Terminal →
            </Link>
            <Link
              href="/members/analisis"
              className="btn btn-ghost min-h-[44px] w-full justify-center !border-mint/25 !text-mint !py-2.5 hover:!bg-mint/[0.08] sm:w-auto"
            >
              Open BVsmart Analysis
            </Link>
          </div>
        </div>
      </div>

      {/* Four wallets */}
      <section aria-labelledby="wallets-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label">BVcredit wallets</p>
            <h2 id="wallets-heading" className="mt-2 font-display text-xl font-semibold text-white">
              Your four wallets
            </h2>
          </div>
          <Link href="/members/wallet" className="text-sm font-medium text-mint hover:text-white">
            Manage wallets →
          </Link>
        </div>
        <div className="grid w-full max-w-full min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {WALLET_DEFS.map((wallet) => {
            const balance = balances.get(wallet.key) ?? 0;
            return (
              <SpotlightCard
                key={wallet.key}
                className={`card flex w-full max-w-full min-w-0 flex-col justify-between overflow-hidden !rounded-2xl p-4 sm:p-5 ${
                  wallet.primary
                    ? "!border-mint/35 bg-gradient-to-b from-mint/[0.08] to-transparent shadow-[0_0_40px_-24px_rgba(0, 229, 204,0.6)]"
                    : ""
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="label max-w-[165px] leading-snug">{wallet.name}</p>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {wallet.primary ? (
                        <span className="rounded-full border border-mint/35 bg-mint/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-mint">
                          PRIMARY
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-mint/20 bg-mint/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-mint">
                          <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                          ACTIVE
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-4 font-display text-2xl font-bold tracking-tight text-white">
                    {balance.toLocaleString()} <span className="text-sm font-medium text-muted">BVcredit</span>
                  </p>
                  <p className="mt-1 text-xs text-faint">≈ ${(balance / 100).toFixed(2)} USD · 1 USD = 100 BVcredit</p>
                  <p className="mt-3 text-xs leading-relaxed text-muted">{wallet.description}</p>
                </div>
                <div className="mt-5">
                  <Link
                    href={wallet.href}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-mint/25 bg-mint/[0.08] px-3 py-2 text-xs font-semibold text-mint transition hover:bg-mint/[0.14]"
                  >
                    {wallet.action}
                  </Link>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* Recent transactions + quick actions */}
      <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-2">
        <section className="card flex h-full w-full max-w-full min-w-0 flex-col overflow-hidden p-4 sm:p-6" aria-labelledby="recent-transactions-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label">Wallet activity</p>
              <h2 id="recent-transactions-heading" className="mt-2 font-display text-xl font-semibold text-white">
                Recent Transactions
              </h2>
            </div>
            <Link href="/members/transactions" className="text-xs font-semibold text-mint hover:text-white">
              View all →
            </Link>
          </div>

          {transactions.length === 0 ? (
            <div className="mt-5 flex w-full max-w-full flex-1 flex-col items-center justify-center whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center sm:p-6">
              <p className="text-sm text-muted">
                No transactions yet. Transfer BVcredit from your Main Wallet or request a top-up (minimum $10.00
                USD = 1,000 BVcredit).
              </p>
              <Link href="/members/wallet" className="btn btn-primary mt-4 min-h-[44px] !py-2.5 text-xs">
                Open Wallet &amp; Transfers
              </Link>
            </div>
          ) : (
            <ul className="mt-5 flex-1 divide-y divide-line">
              {transactions.map((tx) => {
                const amount = Number(tx.amount_credits ?? 0);
                const positive = amount >= 0;
                return (
                  <li key={String(tx.id)} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-fg">
                        {entryLabel(String(tx.entry_type ?? ""))}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-faint">
                        {WALLET_LABELS[String(tx.wallet_type)] ?? String(tx.wallet_type ?? "—")} ·{" "}
                        {new Date(tx.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </p>
                    </div>
                    <p
                      className={`num shrink-0 text-right text-sm font-semibold ${
                        positive ? "text-mint" : "text-[#ff9aaa]"
                      }`}
                    >
                      {positive ? "+" : ""}
                      {amount.toLocaleString()}
                      <span className="block text-[10px] font-normal text-faint">BVcredit</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card flex h-full w-full max-w-full min-w-0 flex-col overflow-hidden p-4 sm:p-6" aria-labelledby="quick-actions-heading">
          <div>
            <p className="label">Shortcuts</p>
            <h2 id="quick-actions-heading" className="mt-2 font-display text-xl font-semibold text-white">
              Quick Actions / Market &amp; AI
            </h2>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Link
              href="/terminal"
              className="flex min-h-[44px] items-center justify-center rounded-xl border border-mint/25 bg-mint/[0.08] px-3 py-2.5 text-center text-xs font-semibold text-mint transition hover:bg-mint/[0.14]"
            >
              Open Terminal
            </Link>
            <Link
              href="/members/analisis"
              className="flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-white/[0.02] px-3 py-2.5 text-center text-xs font-semibold text-fg transition hover:border-mint/30 hover:bg-mint/[0.06] hover:text-mint"
            >
              Try BVsmart Analysis
            </Link>
            <Link
              href="/members/wallet"
              className="flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-white/[0.02] px-3 py-2.5 text-center text-xs font-semibold text-fg transition hover:border-mint/30 hover:bg-mint/[0.06] hover:text-mint"
            >
              Manage Wallet
            </Link>
            <Link
              href="/members/affiliate"
              className="flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-white/[0.02] px-3 py-2.5 text-center text-xs font-semibold text-fg transition hover:border-mint/30 hover:bg-mint/[0.06] hover:text-mint"
            >
              Invite &amp; Earn (Affiliate)
            </Link>
          </div>
          <p className="mt-auto pt-4 text-xs leading-relaxed text-faint">
            BVsmart Analysis uses BVcredit from your BVsmart Analysis Wallet. Transfer from Main Wallet before your
            first AI Analyst message.
          </p>
        </section>
      </div>

      {/* Getting started + member profile */}
      <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-2">
        <section className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-6" aria-labelledby="getting-started-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label">Getting started</p>
              <h2 id="getting-started-heading" className="mt-2 font-display text-xl font-semibold text-white">
                Set up your BlackVant workspace
              </h2>
            </div>
            <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
              {`${completedCount}/${checklist.length} complete`}
            </span>
          </div>
          <ol className="mt-5 divide-y divide-line">
            {checklist.map((item) => (
              <li key={item.title} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
                <span
                  className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] font-bold ${
                    item.done
                      ? "border-mint/30 bg-mint/15 text-mint"
                      : "border-line bg-white/[0.03] text-faint"
                  }`}
                  aria-hidden="true"
                >
                  {item.done ? "✓" : "•"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-fg">
                    {item.title}{" "}
                    <span className="ml-1 rounded-full border border-line bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium text-faint">
                      {item.done ? "Done" : "To do"}
                    </span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{item.description}</p>
                </div>
                <Link
                  href={item.href}
                  className="inline-flex min-h-[44px] shrink-0 items-center text-xs font-semibold text-mint hover:text-white"
                >
                  {item.cta} →
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-6" aria-labelledby="member-profile-heading">
          <p className="label">Member Profile</p>
          <h2 id="member-profile-heading" className="mt-2 font-display text-xl font-semibold text-white">
            Your account
          </h2>
          <div className="mt-5 flex items-center gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-mint/15 font-display text-lg font-bold text-mint ring-1 ring-mint/25">
              {name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{name}</p>
              <p className="break-all text-sm text-muted">{user.email}</p>
            </div>
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <dt className="text-muted">Plan</dt>
              <dd className="font-medium text-fg">PAYG</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <dt className="text-muted">Status</dt>
              <dd className="inline-flex items-center gap-2 font-medium text-mint">
                <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                {emailVerified ? "Active" : "Pending"}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <dt className="text-muted">Member since</dt>
              <dd className="font-medium text-fg">{memberSince}</dd>
            </div>
          </dl>
          <Link
            href="/members/profile"
            className="btn btn-ghost mt-5 min-h-[44px] w-full !py-2.5"
          >
            Edit Profile
          </Link>
          <p className="mt-4 text-xs leading-relaxed text-faint">{DISCLAIMER_TEXT}</p>
        </section>
      </div>
    </div>
  );
}
