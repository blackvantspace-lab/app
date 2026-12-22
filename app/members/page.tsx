import type { Metadata } from "next";
import Link from "next/link";
import { displayName, getProfile, requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { NavIcon } from "@/components/members/MembersNav";
import { SpotlightCard } from "@/components/ui/motion/SpotlightCard";

export const metadata: Metadata = { title: "Overview" };

const WALLET_DEFS = [
  {
    key: "main",
    name: "Main Wallet",
    description: "Top-ups, referral commissions and transfers to other BVsmart wallets.",
    href: "/members/wallet",
  },
  {
    key: "analisis",
    name: "BVsmart Analysis Wallet",
    description: "PAYG credits for AI Analyst messages, screener exports and saved analysis.",
    href: "/members/ai-analyst",
  },
  {
    key: "plugin",
    name: "BVsmart Plug-in Wallet",
    description: "Prototype broker plug-in wallet for the 30% profit-share fee.",
    href: "/members/plugin",
  },
  {
    key: "trading",
    name: "BVsmart Trading Wallet",
    description: "Managed trading wallet tracking principal and profit-share PnL.",
    href: "/members/trading",
  },
] as const;

function ActionCard({
  href,
  icon,
  title,
  description,
  cta,
}: {
  href: string;
  icon: "ai" | "screener" | "wallet" | "affiliate" | "terminal";
  title: string;
  description: string;
  cta: string;
}) {
  return (
    <Link href={href} className="card card-hover group block p-5">
      <div className="flex items-start gap-4">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-mint/20 bg-mint/10 text-mint">
          <NavIcon name={icon} className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-semibold text-white">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-mint">
            {cta}
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" fill="none" aria-hidden="true">
              <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </p>
        </div>
      </div>
    </Link>
  );
}

export default async function MembersDashboardPage() {
  const user = await requireUser();
  const profile = await getProfile();
  const supabase = await createClient();

  const { data: wallets } = await supabase
    .from("wallets")
    .select("wallet_type, balance_credits")
    .eq("user_id", user.id);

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

  const checklist = [
    {
      title: "Verify your email",
      done: emailVerified,
      description: emailVerified ? "Your email address is verified." : "Confirm your email to secure your account.",
      href: "/members/profile",
      cta: "Review profile",
    },
    {
      title: "Explore BVsmart Analysis",
      done: false,
      description: "Open the AI Analyst and see the 7-factor read on any of the 22 instruments.",
      href: "/members/ai-analyst",
      cta: "Open BVsmart Analysis",
    },
    {
      title: "Transfer BVcredit between wallets",
      done: (balances.get("main") ?? 0) > 0 || (balances.get("analisis") ?? 0) > 0,
      description: "Move credits from your Main Wallet to the product wallet you want to use.",
      href: "/members/wallet",
      cta: "Open wallets",
    },
    {
      title: "Connect a broker (prototype)",
      done: false,
      description: "Review the BVsmart Plug-in workflow, demo/live mode and 30% profit-share example.",
      href: "/members/plugin",
      cta: "View Plug-in overview",
    },
    {
      title: "Review the disclaimer",
      done: false,
      description: "BlackVant is analytical and educational software only — not financial advice.",
      href: "/pricing",
      cta: "Read disclaimer",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-panel via-panel to-mint/[0.06] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-mint/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">Members terminal</p>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Welcome back, <span className="text-gradient">{firstName}</span>.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Your BlackVant workspace is ready. Track markets, screen opportunities and manage your BVcredit wallets
              in one terminal. <strong className="text-fg">1 USD = 100 BVcredit.</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/terminal" className="btn btn-primary min-h-[44px] !py-2.5">
              Open Terminal →
            </Link>
            <Link href="/members/ai-analyst" className="btn btn-ghost min-h-[44px] !py-2.5">
              Open BVsmart Analysis
            </Link>
            <Link href="/members/wallet" className="btn btn-ghost min-h-[44px] !py-2.5">
              Wallet &amp; Transfers
            </Link>
          </div>
        </div>
      </div>

      <section aria-labelledby="wallets-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {WALLET_DEFS.map((wallet) => {
            const balance = balances.get(wallet.key) ?? 0;
            return (
              <SpotlightCard key={wallet.key} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="label">{wallet.name}</p>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-mint/20 bg-mint/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-mint">
                    <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                    Active
                  </span>
                </div>
                <p className="mt-4 font-display text-2xl font-bold tracking-tight text-white">
                  {balance.toLocaleString()} <span className="text-sm font-medium text-muted">BVcredit</span>
                </p>
                <p className="mt-1 text-xs text-faint">≈ ${(balance / 100).toFixed(2)} USD</p>
                <p className="mt-3 text-xs leading-relaxed text-muted">{wallet.description}</p>
                <Link href={wallet.href} className="mt-4 inline-flex text-xs font-semibold text-mint hover:text-white">
                  Open {wallet.name.split(" ")[0]} →
                </Link>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="card p-5 sm:p-6" aria-labelledby="getting-started-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="label">Getting started</p>
                <h2 id="getting-started-heading" className="mt-2 font-display text-xl font-semibold text-white">
                  Set up your BlackVant workspace
                </h2>
              </div>
              <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
                {checklist.filter((item) => item.done).length}/{checklist.length} complete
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
                  <Link href={item.href} className="shrink-0 text-xs font-semibold text-mint hover:text-white">
                    {item.cta} →
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="tools-heading">
            <div className="mb-4">
              <p className="label">Quick access</p>
              <h2 id="tools-heading" className="mt-2 font-display text-xl font-semibold text-white">
                Your terminal tools
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ActionCard href="/terminal" icon="terminal" title="Terminal" description="Open the chart workspace with live-style market monitoring and signal context." cta="Open Terminal" />
              <ActionCard href="/members/ai-analyst" icon="ai" title="BVsmart Analysis" description="Ask the BlackVant engine about any instrument, setup or market condition." cta="Open AI Analyst" />
              <ActionCard href="/members/screener" icon="screener" title="Market Screener" description="Scan forex, crypto and stocks for the strongest signals across the engine." cta="Open screener" />
              <ActionCard href="/members/wallet" icon="wallet" title="Wallet & Transfers" description="Manage all four BVcredit wallets, top-ups and transfers in one place." cta="Open wallets" />
              <ActionCard href="/members/affiliate" icon="affiliate" title="Affiliate Program" description="Invite traders and earn BVcredit on every top-up and platform fee." cta="Open affiliate" />
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <div className="card p-5 sm:p-6">
            <p className="label">Member profile</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Your account</h2>
            <div className="mt-5 flex items-center gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-mint/15 font-display text-lg font-bold text-mint ring-1 ring-mint/25">
                {name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{name}</p>
                <p className="truncate text-sm text-muted">{user.email}</p>
              </div>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
                <dt className="text-muted">Plan</dt>
                <dd className="font-medium text-fg">Pay-As-You-Go</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
                <dt className="text-muted">Status</dt>
                <dd className="inline-flex items-center gap-2 font-medium text-mint">
                  <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                  {emailVerified ? "Active" : "Pending"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
                <dt className="text-muted">Member since</dt>
                <dd className="font-medium text-fg">{memberSince}</dd>
              </div>
            </dl>
            <Link href="/members/profile" className="btn btn-ghost mt-5 min-h-[44px] w-full !py-2.5">
              Manage profile &amp; security
            </Link>
          </div>

          <div className="card border-mint/15 bg-gradient-to-b from-mint/[0.07] to-transparent p-5 sm:p-6">
            <p className="label text-mint">BVcredit</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">How credits work</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              <strong className="text-fg">1 USD = 100 BVcredit.</strong> Top up your Main Wallet, then transfer credits
              to the BVsmart Analysis, Plug-in or Trading wallet when you need them.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-faint">
              Analytical and educational software only. Not financial advice. Trading involves risk.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
