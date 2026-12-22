import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { affiliateLink } from "@/lib/affiliate/utils";
import { SpotlightCard } from "@/components/ui/motion/SpotlightCard";
import { AffiliateShare } from "@/components/members/AffiliateShare";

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
  status: string;
  created_at: string;
};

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
  plugin_fee: "Plugin fee",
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

  const rates = [
    { label: "Top-up", value: Number(settings?.topup_commission_pct ?? 10) },
    { label: "Plugin fee", value: Number(settings?.plugin_fee_commission_pct ?? 20) },
    { label: "Trading fee", value: Number(settings?.trading_fee_commission_pct ?? 20) },
    { label: "AI usage", value: Number(settings?.ai_usage_commission_pct ?? 5) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Members terminal</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Affiliate Program
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Kongsi kod referral anda dan terima komisen BVcredit ke wallet Main setiap kali rakan yang dirujuk
          menggunakan perkhidmatan berbayar BlackVant.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <SpotlightCard className="card border-mint/15 bg-gradient-to-b from-mint/[0.07] to-transparent p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label text-mint">Link affiliate</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">Kod referral anda</h2>
            </div>
            <span className="rounded-full border border-mint/30 bg-mint/10 px-3 py-1 font-mono text-sm font-bold tracking-[0.18em] text-mint">
              {code || "—"}
            </span>
          </div>

          <div className="mt-5">
            {link ? (
              <AffiliateShare link={link} code={code} />
            ) : (
              <p className="rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-sm text-muted">
                Kod referral belum dijana. Sila semak semula sebentar lagi.
              </p>
            )}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-ink/40 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Total dirujuk</p>
              <p className="mt-2 font-display text-2xl font-bold text-white">{totalReferred}</p>
            </div>
            <div className="rounded-xl border border-line bg-ink/40 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Aktif</p>
              <p className="mt-2 font-display text-2xl font-bold text-white">{activeReferrals}</p>
            </div>
          </div>
        </SpotlightCard>

        <SpotlightCard className="card p-6 lg:col-span-2">
          <p className="label">Pendapatan</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Total komisen</h2>
          <p className="mt-4 font-display text-4xl font-bold tracking-tight text-mint">
            {totalEarned.toLocaleString()} <span className="text-base font-medium text-muted">BVcredit</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            Anggaran <span className="font-medium text-fg">${(totalEarned / 100).toFixed(2)} USD</span> · 1 USD = 100
            BVcredit
          </p>
          {pendingCredits > 0 && (
            <p className="mt-1 text-xs text-amber-200">{pendingCredits.toLocaleString()} BVcredit pending</p>
          )}

          <div className="mt-6 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Kadar semasa</p>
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
            Cookie referral sah selama {Number(settings?.cookie_days ?? 30)} hari selepas link dibuka.
            {settings && settings.active === false ? " Program affiliate sedang tidak aktif." : ""}
          </p>
        </SpotlightCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="label">Rakan dirujuk</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">Recent referrals</h2>
            </div>
            <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
              {referrals.length} dipapar
            </span>
          </div>

          {referrals.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-8 text-center">
              <p className="text-sm font-medium text-fg">Belum ada rakan dirujuk</p>
              <p className="mt-2 text-sm text-muted">
                Kongsi link affiliate anda untuk mula menjana komisen.
              </p>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                    <th className="pb-3 pr-4 font-semibold">Rakan</th>
                    <th className="pb-3 pr-4 font-semibold">E-mel</th>
                    <th className="pb-3 pr-4 font-semibold">Sertai</th>
                    <th className="pb-3 font-semibold">Komisen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {referrals.map((r, idx) => (
                    <tr key={`${r.masked_email}-${idx}`}>
                      <td className="py-3 pr-4 font-medium text-fg">{r.display_name || "Member"}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-muted">{r.masked_email}</td>
                      <td className="py-3 pr-4 whitespace-nowrap text-muted">{fmtDate(r.joined_at)}</td>
                      <td className="py-3 text-mint">
                        {Number(r.total_commission_credits ?? 0).toLocaleString()} BVcredit
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="label">Sejarah komisen</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">Commission history</h2>
            </div>
            <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
              {commissions.length} rekod
            </span>
          </div>

          {commissions.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-8 text-center">
              <p className="text-sm font-medium text-fg">Belum ada komisen</p>
              <p className="mt-2 text-sm text-muted">
                Komisen akan muncul apabila rakan yang dirujuk membuat top-up atau menggunakan perkhidmatan.
              </p>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                    <th className="pb-3 pr-4 font-semibold">Sumber</th>
                    <th className="pb-3 pr-4 font-semibold">Base</th>
                    <th className="pb-3 pr-4 font-semibold">%</th>
                    <th className="pb-3 pr-4 font-semibold">Komisen</th>
                    <th className="pb-3 pr-4 font-semibold">Status</th>
                    <th className="pb-3 font-semibold">Tarikh</th>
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
                        +{Number(c.commission_credits).toLocaleString()}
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
          )}
        </section>
      </div>

      <p className="text-xs text-faint">
        Komisen dikreditkan secara automatik ke wallet <span className="text-muted">Main</span> anda. Semak
        rekod penuh dalam{" "}
        <Link href="/members/transactions" className="text-mint hover:underline">
          Transaction History
        </Link>
        .
      </p>
    </div>
  );
}
