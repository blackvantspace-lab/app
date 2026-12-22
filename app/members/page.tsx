import type { Metadata } from "next";
import Link from "next/link";
import { displayName, getProfile, requireUser } from "@/lib/auth/session";
import { NavIcon } from "@/components/members/MembersNav";
import { SpotlightCard } from "@/components/ui/motion/SpotlightCard";

export const metadata: Metadata = { title: "Dashboard" };

function StatCard({
  label,
  value,
  note,
  accent = "mint",
}: {
  label: string;
  value: string;
  note: string;
  accent?: "mint" | "amber" | "violet";
}) {
  const ring =
    accent === "amber"
      ? "text-amber bg-amber/10 border-amber/20"
      : accent === "violet"
        ? "text-violet bg-violet/10 border-violet/20"
        : "text-mint bg-mint/10 border-mint/20";
  const dot = accent === "amber" ? "bg-amber" : accent === "violet" ? "bg-violet" : "bg-mint";
  return (
    <SpotlightCard className="card p-5">
      <div className="flex items-start justify-between gap-4">
        <p className="label">{label}</p>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${ring}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
          Live
        </span>
      </div>
      <p className="mt-4 font-display text-2xl font-bold tracking-tight text-white">{value}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">{note}</p>
    </SpotlightCard>
  );
}

function ActionCard({
  href,
  icon,
  title,
  description,
  cta,
}: {
  href: string;
  icon: "ai" | "screener" | "signals" | "wallet";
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

const ACTIVITY = [
  { title: "Account created", detail: "Your BlackVant members profile is active.", when: "Just now", tone: "mint" as const },
  { title: "Wallet ready", detail: "Credit wallet will appear here once billing is enabled.", when: "Pending", tone: "amber" as const },
  { title: "AI Analyst available", detail: "Run market analysis from the terminal any time.", when: "Available", tone: "mint" as const },
];

export default async function MembersDashboardPage() {
  const user = await requireUser();
  const profile = await getProfile();
  const name = displayName(user, profile);
  const firstName = name.split(" ")[0] || "Member";
  const memberSince = new Date(profile?.created_at ?? user.created_at).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const emailVerified = !!user.email_confirmed_at;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-panel via-panel to-mint/[0.06] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-mint/10 blur-3xl" />
        <div className="pointer-events-none absolute right-24 bottom-0 h-32 w-32 rounded-full bg-mint/5 blur-2xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">Members terminal</p>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Welcome back, <span className="text-gradient">{firstName}</span>.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Your BlackVant workspace is ready. Track markets, screen opportunities, and use the AI Analyst — all from one terminal.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/ai" className="btn btn-primary !py-2.5">
              Open AI Analyst
            </Link>
            <Link href="/screener" className="btn btn-ghost !py-2.5">
              Open screener
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Wallet balance" value="0 credits" note="Pay-as-you-go credits. Top-ups coming soon." accent="mint" />
        <StatCard label="Account status" value={emailVerified ? "Active" : "Pending verification"} note={emailVerified ? "Email verified. Your account is in good standing." : "Confirm your email to fully activate your account."} accent={emailVerified ? "mint" : "amber"} />
        <StatCard label="Member since" value={memberSince} note="Thanks for being an early BlackVant member." accent="violet" />
        <StatCard label="Plan" value="PAYG" note="Pay only for what you use. No subscription required." accent="mint" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div>
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <p className="label">Quick access</p>
                <h2 className="mt-2 font-display text-xl font-semibold text-white">Your terminal tools</h2>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ActionCard href="/ai" icon="ai" title="AI Analyst" description="Ask the BlackVant engine about any instrument, setup, or market condition." cta="Launch analyst" />
              <ActionCard href="/screener" icon="screener" title="Market Screener" description="Scan forex, crypto, and stocks for the strongest signals across the engine." cta="Open screener" />
              <ActionCard href="/members/signals" icon="signals" title="Signals" description="Personalised signal feed and alerts tailored to your watchlist." cta="Preview" />
              <ActionCard href="/members/wallet" icon="wallet" title="Wallet & Billing" description="Manage PAYG credits, top-ups, and billing details in one place." cta="Preview" />
            </div>
          </div>

          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="label">Recent activity</p>
                <h2 className="mt-2 font-display text-xl font-semibold text-white">Account activity</h2>
              </div>
              <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">Preview</span>
            </div>
            <div className="mt-5 divide-y divide-line">
              {ACTIVITY.map((item) => (
                <div key={item.title} className="flex items-start gap-4 py-4 first:pt-0 last:pb-0">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.tone === "amber" ? "bg-amber" : "bg-mint"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-fg">{item.title}</p>
                    <p className="mt-1 text-sm text-muted">{item.detail}</p>
                  </div>
                  <span className="shrink-0 text-xs text-faint">{item.when}</span>
                </div>
              ))}
            </div>
          </div>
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
            <Link href="/members/profile" className="btn btn-ghost mt-5 w-full !py-2.5">
              Manage profile & security
            </Link>
          </div>

          <div className="card border-mint/15 bg-gradient-to-b from-mint/[0.07] to-transparent p-5 sm:p-6">
            <p className="label text-mint">Wallet & billing</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Credit wallet</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Your PAYG credit balance and top-up controls will appear here. Payments are not enabled in this phase.
            </p>
            <div className="mt-5 rounded-xl border border-line bg-ink/40 p-4">
              <p className="text-xs uppercase tracking-[0.16em] text-faint">Available balance</p>
              <p className="mt-2 font-display text-2xl font-bold text-white">0 <span className="text-base font-medium text-muted">credits</span></p>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-faint">Wallet deductions are not active yet. No charges can be made.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
