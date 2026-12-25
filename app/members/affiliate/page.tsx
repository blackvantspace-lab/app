import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { affiliateLink } from "@/lib/affiliate/utils";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SpotlightCard } from "@/components/ui/motion/SpotlightCard";
import { AffiliateShare } from "@/components/members/AffiliateShare";
import { BVCreditChart } from "@/components/BVCreditChart";
import { MotionReveal } from "@/components/MotionReveal";

export const metadata: Metadata = { title: "Affiliate" };

type RecentReferral = {
  display_name: string;
  masked_email: string;
  joined_at: string;
  total_commission_credits: number;
};

type RecentCommission = {
  id: string;
  source_type: string;
  source_ref_id: string | null;
  base_credits: number;
  commission_pct: number;
  commission_credits: number;
  credited_credits?: number;
  status: string;
  created_at: string;
};

/** Commissions may be fractional (e.g. 0.25 BVcredit from AI usage). */
function fmtCommission(value: unknown): string {
  return Number(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type AffiliateSummary = {
  referral_code: string | null;
  total_referred: number;
  active_referrals?: number;
  total_earned_credits: number;
  pending_credits?: number;
  commission_by_source?: Record<string, number>;
  recent_referrals: RecentReferral[];
  recent_commissions: RecentCommission[];
};

const SOURCE_LABELS: Record<string, string> = {
  topup: "Top-up",
  plugin_fee: "Plug-in fee",
  trading_fee: "Trading fee",
  ai_usage: "AI usage",
  manual: "Manual",
};

function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
}

function statusBadge(status: string): string {
  const tone =
    status === "credited"
      ? "border-mint/30 bg-mint/10 text-mint"
      : status === "pending"
        ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
        : "border-line bg-white/[0.04] text-muted";
  return `rounded-full border px-2 py-0.5 text-[11px] font-medium ${tone}`;
}

export default async function AffiliatePage() {
  const user = await requireUser();
  const supabase = await createClient();

  const [{ data: summaryData }, { data: settings }] = await Promise.all([
    supabase.rpc("get_affiliate_summary", { p_user_id: user.id }),
    supabase.from("affiliate_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  const summary = (summaryData ?? null) as AffiliateSummary | null;
  const code = summary?.referral_code ?? "";
  const link = code ? affiliateLink(code) : "";
  const totalReferred = summary?.total_referred ?? 0;
  const activeReferrals = summary?.active_referrals ?? 0;
  const totalEarned = Number(summary?.total_earned_credits ?? 0);
  const pendingCredits = Number(summary?.pending_credits ?? 0);
  const referrals = summary?.recent_referrals ?? [];
  const commissions = summary?.recent_commissions ?? [];

  // Commission trend over the last 7 days (credited commissions only).
  // commission (cyan) = daily commission; bvcredit (gold) = running total.
  const now = new Date();
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().slice(0, 10);
  });
  const daily = new Map<string, number>();
  for (const c of commissions) {
    if (c.status !== "credited") continue;
    const day = c.created_at?.slice(0, 10);
    if (day && last7Days.includes(day)) {
      daily.set(day, (daily.get(day) ?? 0) + Number(c.commission_credits));
    }
  }
  let running = 0;
  const chartData = last7Days.map((day) => {
    const dayCommission = daily.get(day) ?? 0;
    running += dayCommission;
    return {
      name: new Date(day).toLocaleDateString("en-US", { weekday: "short" }),
      bvcredit: running,
      commission: dayCommission,
    };
  });

  const rates = [
    { label: "Top-up", value: Number(settings?.topup_commission_pct ?? 10) },
    { label: "Plug-in fee", value: Number(settings?.plugin_fee_commission_pct ?? 20) },
    { label: "Trading fee", value: Number(settings?.trading_fee_commission_pct ?? 20) },
    { label: "AI usage", value: Number(settings?.ai_usage_commission_pct ?? 5) },
  ];

  return (
    <div className="w-full max-w-full min-w-0 overflow-x-hidden box-border space-y-6 px-4">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Affiliate" }]} />
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">Members Area</p>
          <span className="rounded-full border border-bronze/35 bg-bronze/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-bronze-2">
            Premium
          </span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Affiliate Program
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Invite traders and earn BVcredit on every top-up and platform fee.
        </p>
      </div>

      <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-5">
        <SpotlightCard className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl border-mint/15 bg-gradient-to-b from-mint/[0.07] to-transparent p-4 sm:p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label text-mint">Your Referral Link</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">Your Referral Code</h2>
            </div>
            <span className="max-w-full break-all rounded-full border border-mint/30 bg-mint/10 px-3 py-1 font-mono text-sm font-bold tracking-[0.18em] text-mint">
              {code || "—"}
            </span>
          </div>

          <div className="mt-5">
            {link ? (
              <AffiliateShare link={link} code={code} />
            ) : (
              <p className="rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-sm text-muted">
                Your referral code has not been generated yet. Please check back shortly.
              </p>
            )}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-ink/40 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Total Referred</p>
              <p className="mt-2 font-display text-2xl font-bold text-white">{totalReferred}</p>
            </div>
            <div className="rounded-xl border border-line bg-ink/40 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                Active Referrals
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-white">{activeReferrals}</p>
            </div>
          </div>
        </SpotlightCard>

        <SpotlightCard className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6 lg:col-span-2">
          <p className="label">Earnings</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Total Commission</h2>
          <p className="mt-4 font-display text-4xl font-bold tracking-tight text-mint">
            {fmtCommission(totalEarned)} <span className="text-base font-medium text-muted">BVcredit</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            Estimated <span className="font-medium text-fg">${(totalEarned / 100).toFixed(2)} USD</span> · 1 USD =
            100 BVcredit
          </p>
          {pendingCredits > 0 && (
            <p className="mt-1 text-xs text-amber-200">
              {fmtCommission(pendingCredits)} BVcredit pending — credited to your Main Wallet as whole BVcredit
              once the pending total reaches 1.00 BVcredit.
            </p>
          )}

          <div className="mt-6 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Current Rates</p>
            {rates.map((r) => (
              <div
                key={r.label}
                className="flex items-center justify-between rounded-xl border border-line bg-white/[0.02] px-3 py-2.5 text-sm"
              >
                <span className="text-muted">{r.label}</span>
                <span className="font-semibold text-mint">{r.value}%</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-faint">
            Referral cookie is valid for {Number(settings?.cookie_days ?? 30)} days after the link is opened.
            {settings && settings.active === false ? " The affiliate program is currently inactive." : ""}
          </p>
        </SpotlightCard>
      </div>

      <MotionReveal className="mb-6" delay={0.1}>
        <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="label">Commission Trend</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">BVcredit &amp; Affiliate Commission</h2>
            </div>
            <span className="shrink-0 rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
              Last 7 days
            </span>
          </div>
          <p className="mt-2 text-sm text-muted">
            BVcredit (gold) shows your running commission total; Affiliate Commission (cyan) shows daily credited
            commissions. Falls back to sample data when no credited commissions exist yet.
          </p>
          <div className="mt-4 w-full min-w-0">
            <BVCreditChart data={chartData} />
          </div>
        </section>
      </MotionReveal>

      <div className="grid w-full max-w-full min-w-0 gap-6 xl:grid-cols-2">
        <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="label">Referred Users</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">Recent Referrals</h2>
            </div>
            <span className="shrink-0 rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
              {referrals.length} shown
            </span>
          </div>

          {referrals.length === 0 ? (
            <div className="mt-6 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center sm:p-6">
              <p className="text-sm font-medium text-fg">
                No referrals yet. Share your link to start earning.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-5 space-y-3 sm:hidden">
                {referrals.map((r, idx) => (
                  <div
                    key={`m-${r.masked_email}-${idx}`}
                    className="w-full max-w-full min-w-0 rounded-xl border border-line bg-white/[0.02] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-words text-sm font-medium text-fg">
                        {r.display_name || "Member"}
                      </p>
                      <span className="shrink-0 text-right text-xs font-medium text-mint">
                        {fmtCommission(r.total_commission_credits)} BVcredit
                      </span>
                    </div>
                    <p className="mt-1.5 break-all font-mono text-xs text-muted">{r.masked_email}</p>
                    <p className="mt-2 break-words text-[11px] text-faint">Joined {fmtDate(r.joined_at)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 hidden w-full max-w-full overflow-x-auto sm:block">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                      <th className="pb-3 pr-4 font-semibold">Referred User</th>
                      <th className="pb-3 pr-4 font-semibold">Email</th>
                      <th className="pb-3 pr-4 font-semibold">Joined</th>
                      <th className="pb-3 font-semibold">Commission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {referrals.map((r, idx) => (
                      <tr key={`${r.masked_email}-${idx}`}>
                        <td className="py-3 pr-4 font-medium text-fg">{r.display_name || "Member"}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-muted">{r.masked_email}</td>
                        <td className="py-3 pr-4 whitespace-nowrap text-muted">{fmtDate(r.joined_at)}</td>
                        <td className="py-3 text-mint">
                          {fmtCommission(r.total_commission_credits)} BVcredit
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="label">Commission History</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">Recent Commissions</h2>
            </div>
            <span className="shrink-0 rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
              {commissions.length} records
            </span>
          </div>

          {commissions.length === 0 ? (
            <div className="mt-6 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center sm:p-6">
              <p className="text-sm font-medium text-fg">No commissions yet.</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Commissions will appear when referred users top up or use paid features.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-5 space-y-3 sm:hidden">
                {commissions.map((c) => (
                  <div
                    key={`m-${c.id}`}
                    className="w-full max-w-full min-w-0 rounded-xl border border-line bg-white/[0.02] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full border border-line bg-white/[0.04] px-2 py-0.5 text-xs text-fg">
                        {SOURCE_LABELS[c.source_type] ?? c.source_type}
                      </span>
                      <span className={statusBadge(c.status)}>{c.status}</span>
                    </div>
                    <div className="mt-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] text-faint">Base amount</p>
                        <p className="break-words text-sm text-muted">
                          {Number(c.base_credits).toLocaleString()} · {Number(c.commission_pct).toFixed(2)}%
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[11px] text-faint">Commission</p>
                        <p className="text-sm font-medium text-mint">
                          +{fmtCommission(c.commission_credits)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 break-words text-[11px] text-faint">{fmtDate(c.created_at)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 hidden w-full max-w-full overflow-x-auto sm:block">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                      <th className="pb-3 pr-4 font-semibold">Source</th>
                      <th className="pb-3 pr-4 font-semibold">Base Amount</th>
                      <th className="pb-3 pr-4 font-semibold">Rate</th>
                      <th className="pb-3 pr-4 font-semibold">Commission</th>
                      <th className="pb-3 pr-4 font-semibold">Status</th>
                      <th className="pb-3 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {commissions.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 pr-4">
                          <span className="rounded-full border border-line bg-white/[0.04] px-2 py-0.5 text-xs text-fg">
                            {SOURCE_LABELS[c.source_type] ?? c.source_type}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-muted">{Number(c.base_credits).toLocaleString()}</td>
                        <td className="py-3 pr-4 text-muted">{Number(c.commission_pct).toFixed(2)}%</td>
                        <td className="py-3 pr-4 font-medium text-mint">
                          +{fmtCommission(c.commission_credits)}
                        </td>
                        <td className="py-3 pr-4">
                          <span className={statusBadge(c.status)}>{c.status}</span>
                        </td>
                        <td className="py-3 whitespace-nowrap text-xs text-muted">{fmtDate(c.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      <p className="break-words text-xs leading-relaxed text-faint">
        Commission accrues in BVcredit and is credited automatically to your <span className="text-muted">Main</span>{" "}
        wallet. Fractional commissions (e.g. 0.25 BVcredit from AI usage) are kept as pending and paid out as whole
        BVcredit once your pending total reaches 1.00 BVcredit. BVcredit is non-withdrawable internal usage credit.
        View full records in{" "}
        <Link href="/members/transactions" className="text-mint hover:underline">
          Transaction History
        </Link>
        .
      </p>
    </div>
  );
}
