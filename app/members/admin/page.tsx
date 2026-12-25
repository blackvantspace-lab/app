import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { requireAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  AffiliateSettingsForm,
  AffiliateStatusForm,
  ManagedPnlForm,
  ManagedWithdrawalDecisionForm,
  TopupDecisionForms,
  WithdrawalRequestDecisionForm,
} from "@/components/members/AdminForms";
import { AdminCreditMemberForm } from "@/components/members/AdminCreditMemberForm";

export const metadata: Metadata = { title: "Admin" };

type Row = Record<string, unknown>;

function fmtDate(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString();
}

function statusBadge(status: unknown): string {
  const s = String(status ?? "—");
  const tone =
    s === "pending" || s === "pending_verification"
      ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
      : s === "paid" || s === "active"
        ? "border-mint/30 bg-mint/10 text-mint"
        : s === "rejected" || s === "failed"
          ? "border-bear/30 bg-bear/10 text-[#ff9aaa]"
          : "border-line bg-white/[0.04] text-muted";
  return `rounded-full border px-2 py-0.5 text-[11px] font-medium ${tone}`;
}

export default async function AdminPage() {
  const adminUser = await requireAdmin();
  const adminEmail = adminUser.email ?? null;
  const admin = createAdminClient();

  if (!admin) {
    return (
      <div className="w-full max-w-full min-w-0 space-y-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow">Members Area</p>
            <span className="rounded-full border border-bronze/35 bg-bronze/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-bronze-2">Admin</span>
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Admin</h1>
        </div>
        <div className="card w-full max-w-full min-w-0 overflow-hidden border-amber-400/30 bg-amber-400/[0.06] p-4 sm:p-6">
          <p className="label text-amber-200">Configuration required</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">
            SUPABASE_SERVICE_ROLE_KEY is not set
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            The admin page requires the server-only key{" "}
            <code className="text-fg">SUPABASE_SERVICE_ROLE_KEY</code> to approve top-ups, process withdrawals, and
            record PnL. Set it in Vercel Environment Variables (Production) and{" "}
            <code className="text-fg">.env.local</code> — do not use the{" "}
            <code className="text-fg">NEXT_PUBLIC_</code> prefix.
          </p>
        </div>
      </div>
    );
  }

  const [
    { data: topups },
    { data: withdrawalRequests },
    { data: managedWithdrawals },
    { data: pnlEntries },
    { data: audit },
    { data: managedAccounts },
    { data: affiliateSettings },
    { data: affiliateReferrals },
    { data: affiliateCommissions },
    { data: profileDirectory },
  ] = await Promise.all([
    admin
      .from("topup_orders")
      .select("id, user_id, method, usd_amount, credits_amount, status, payment_ref, proof_url, note, created_at")
      .in("status", ["pending", "pending_verification"])
      .order("created_at", { ascending: true })
      .limit(50),
    admin
      .from("withdrawal_requests")
      .select("id, user_id, amount_credits, status, ref, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(50),
    admin
      .from("managed_withdrawals")
      .select("id, user_id, amount_credits, status, ref, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(50),
    admin
      .from("managed_pnl_entries")
      .select("id, user_id, period_label, gross_pnl_usd, platform_share_pct, platform_fee_usd, net_pnl_usd, net_pnl_credits, note, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("admin_audit_log")
      .select("id, admin_id, action, target_type, target_id, payload, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    admin.from("managed_accounts").select("id, user_id, principal_credits, platform_share_pct, status"),
    admin.from("affiliate_settings").select("*").eq("id", 1).maybeSingle(),
    admin.from("affiliate_referrals").select("id, referrer_id, referred_user_id, referral_code, created_at"),
    admin.from("affiliate_commissions").select("referrer_id, commission_credits, credited_credits, status"),
    admin.from("profiles").select("id, full_name, referral_code, affiliate_status"),
  ]);

  // Recent manual credits for the Credit Member section (own query, latest 10).
  const { data: creditAudit } = await admin
    .from("admin_audit_log")
    .select("id, admin_id, action, target_id, payload, created_at")
    .eq("action", "credit_member_wallet")
    .order("created_at", { ascending: false })
    .limit(10);

  const emailById = new Map<string, string>();
  try {
    const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of listed?.users ?? []) {
      if (u.email) emailById.set(u.id, u.email);
    }
  } catch {
    // email directory is best-effort; fall back to user ids
  }
  const who = (id: unknown) => {
    if (!id) return "—";
    const s = String(id);
    return emailById.get(s) ?? s.slice(0, 8);
  };

  // Normalise credit audit rows (payload is jsonb: {email, wallet_type, amount, note}).
  const creditRows = ((creditAudit ?? []) as Row[]).map((r) => {
    const p = (r.payload ?? {}) as Row;
    return {
      id: String(r.id),
      admin: who(r.admin_id),
      email: String(p.email ?? "—"),
      wallet: String(p.wallet_type ?? "—"),
      amount: Number(p.amount ?? 0),
      note: p.note ? String(p.note) : "—",
      createdAt: fmtDate(r.created_at),
    };
  });

  const topupRows = (topups ?? []) as Row[];
  const withdrawalRequestRows = (withdrawalRequests ?? []) as Row[];
  const managedWithdrawalRows = (managedWithdrawals ?? []) as Row[];
  const pnlRows = (pnlEntries ?? []) as Row[];
  const auditRows = (audit ?? []) as Row[];
  const accountRows = (managedAccounts ?? []) as Row[];
  const affiliateSettingRows = affiliateSettings ? ([affiliateSettings] as Row[]) : [];
  const affiliateSetting = affiliateSettingRows[0] ?? null;
  const affiliateSettingsValues = {
    topup_commission_pct: Number(affiliateSetting?.topup_commission_pct ?? 10),
    plugin_fee_commission_pct: Number(affiliateSetting?.plugin_fee_commission_pct ?? 20),
    trading_fee_commission_pct: Number(affiliateSetting?.trading_fee_commission_pct ?? 20),
    ai_usage_commission_pct: Number(affiliateSetting?.ai_usage_commission_pct ?? 5),
    cookie_days: Number(affiliateSetting?.cookie_days ?? 30),
    active: affiliateSetting?.active !== false,
  };
  const referralRows = (affiliateReferrals ?? []) as Row[];
  const affiliateCommissionRows = (affiliateCommissions ?? []) as Row[];
  const profileRows = (profileDirectory ?? []) as Row[];
  const affiliateAgg = new Map<
    string,
    { profileId: string; code: string; name: string; status: string; referrals: number; credits: number }
  >();
  for (const p of profileRows) {
    const id = String(p.id);
    affiliateAgg.set(id, {
      profileId: id,
      code: String(p.referral_code ?? "—"),
      name: String(p.full_name ?? "").trim() || who(id),
      status: String(p.affiliate_status ?? "active"),
      referrals: 0,
      credits: 0,
    });
  }
  for (const r of referralRows) {
    const id = String(r.referrer_id);
    const agg = affiliateAgg.get(id);
    if (agg) agg.referrals += 1;
  }
  for (const c of affiliateCommissionRows) {
    if (String(c.status) !== "credited") continue;
    const id = String(c.referrer_id);
    const agg = affiliateAgg.get(id);
    if (agg) agg.credits += Number(c.credited_credits ?? c.commission_credits ?? 0);
  }
  const topAffiliates = [...affiliateAgg.values()]
    .filter((a) => a.referrals > 0 || a.credits > 0 || a.code !== "—")
    .sort((a, b) => b.credits - a.credits || b.referrals - a.referrals)
    .slice(0, 10);

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Admin" }]} />
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">Admin console</p>
          <span className="rounded-full border border-bronze/35 bg-bronze/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-bronze-2">Admin</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Admin</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Admin tools: approve top-ups (credit Main wallet), process withdrawal requests, record managed
          PnL, and review the audit trail. All actions are recorded in <code>admin_audit_log</code>.
        </p>
      </div>

      <div className="grid w-full max-w-full min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Pending top-ups", value: topupRows.length },
          { label: "Main withdrawals", value: withdrawalRequestRows.length },
          { label: "Managed withdrawals", value: managedWithdrawalRows.length },
          { label: "Managed accounts", value: accountRows.length },
        ].map((s) => (
          <div key={s.label} className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
            <p className="label">{s.label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-white">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Credit Member section */}
      <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bronze/30 pb-3">
          <div className="min-w-0">
            <p className="label">Credit Member</p>
            <h2 className="mt-2 font-display text-xl font-bold text-white">Manual Credit to Member Wallet</h2>
            <p className="mt-1 text-sm text-muted">
              Credit BVcredit directly to a member&apos;s wallet (1 USD = 100 BVcredit). Every credit is
              recorded in the audit trail.
            </p>
          </div>
          <a href="/members/wallet" className="shrink-0 text-sm text-mint hover:underline">
            View Member Wallets →
          </a>
        </div>

        <AdminCreditMemberForm adminEmail={adminEmail} />

        {/* Recent manual credits */}
        <div className="mt-6 w-full min-w-0">
          <p className="label">Recent Manual Credits</p>
          {creditRows.length === 0 ? (
            <p className="mt-3 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center text-sm text-muted">
              No manual credits recorded yet.
            </p>
          ) : (
            <div className="mt-3 w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                    <th className="pb-3 pr-4 font-semibold">Date</th>
                    <th className="pb-3 pr-4 font-semibold">Admin</th>
                    <th className="pb-3 pr-4 font-semibold">Member</th>
                    <th className="pb-3 pr-4 font-semibold">Wallet</th>
                    <th className="pb-3 pr-4 font-semibold">Amount</th>
                    <th className="pb-3 font-semibold">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {creditRows.map((c) => (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap py-3 pr-4 text-muted">{c.createdAt}</td>
                      <td className="py-3 pr-4 text-fg">{c.admin}</td>
                      <td className="max-w-[220px] truncate py-3 pr-4 text-fg">{c.email}</td>
                      <td className="py-3 pr-4 text-muted">{c.wallet}</td>
                      <td className="py-3 pr-4 font-medium text-mint">
                        {c.amount.toLocaleString()} BVcredit
                      </td>
                      <td className="max-w-[240px] truncate py-3 text-muted">{c.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Technical details — collapsed by default */}
        <details className="mt-6 w-full min-w-0 rounded-xl border border-line bg-white/[0.02] px-4 py-3">
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.12em] text-faint select-none">
            Developer details
          </summary>
          <div className="mt-3 space-y-2 text-xs leading-relaxed text-faint">
            <p>
              Server Action <code className="text-fg">creditMemberWalletAction</code> (lib/admin/actions.ts):
              admin gate via <code className="text-fg">requireAdminForAction()</code>, member lookup via{" "}
              <code className="text-fg">auth.admin.listUsers()</code> (case-insensitive), credit via{" "}
              <code className="text-fg">credit_wallet</code> RPC (
              <code className="text-fg">entry_type=&quot;adjustment&quot;</code>, idempotency key{" "}
              <code className="text-fg">admin_credit:&lt;uuid&gt;</code>, ref{" "}
              <code className="text-fg">admin_manual</code>), audit action{" "}
              <code className="text-fg">credit_member_wallet</code>.
            </p>
            <p>
              Wallet types: <code className="text-fg">main</code>, <code className="text-fg">analysis</code>,{" "}
              <code className="text-fg">plugin</code>, <code className="text-fg">trading</code>. Wallet
              balances refresh on this page after each credit.
            </p>
          </div>
        </details>
      </section>

      <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="label">Top-up orders</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Pending verification</h2>
          </div>
          <span className="shrink-0 rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            {topupRows.length} record(s)
          </span>
        </div>
        {topupRows.length === 0 ? (
          <p className="mt-5 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center text-sm text-muted sm:p-6">
            No top-ups awaiting verification.
          </p>
        ) : (
          <><p className="mt-5 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
          <div className="mt-2 w-full max-w-full overflow-x-auto sm:mt-5">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                  <th className="pb-3 pr-4 font-semibold">#</th>
                  <th className="pb-3 pr-4 font-semibold">Member</th>
                  <th className="pb-3 pr-4 font-semibold">Method</th>
                  <th className="pb-3 pr-4 font-semibold">USD</th>
                  <th className="pb-3 pr-4 font-semibold">Credits</th>
                  <th className="pb-3 pr-4 font-semibold">Proof / Ref</th>
                  <th className="pb-3 pr-4 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {topupRows.map((o) => (
                  <tr key={String(o.id)}>
                    <td className="py-3 pr-4 text-muted">#{String(o.id)}</td>
                    <td className="py-3 pr-4 text-fg">{who(o.user_id)}</td>
                    <td className="py-3 pr-4 text-muted capitalize">{String(o.method ?? "—")}</td>
                    <td className="py-3 pr-4 text-fg">
                      ${Number(o.usd_amount ?? 0).toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 text-mint">
                      {Number(
                        o.credits_amount ?? Math.round(Number(o.usd_amount ?? 0) * 100),
                      ).toLocaleString()}
                    </td>
                    <td className="max-w-[220px] truncate py-3 pr-4 text-muted">
                      {o.proof_url ? (
                        <a
                          href={String(o.proof_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-mint hover:underline"
                        >
                          {String(o.proof_url)}
                        </a>
                      ) : (
                        "—"
                      )}
                      {o.payment_ref ? ` · ${String(o.payment_ref)}` : ""}
                    </td>
                    <td className="py-3 pr-4">
                      <span className={statusBadge(o.status)}>{String(o.status)}</span>
                    </td>
                    <td className="py-3">
                      <TopupDecisionForms orderId={Number(o.id)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div></>
        )}
      </section>

      <div className="grid w-full max-w-full min-w-0 gap-6 xl:grid-cols-2">
        <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Legacy Main-wallet requests</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Withdrawal requests</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            BVcredit is non-withdrawable from Main / Analysis / Plug-in wallets. Legacy requests can only be
            rejected — new withdrawal requests are only accepted from the BVsmart Trading Wallet (Managed Pilot).
          </p>
          {withdrawalRequestRows.length === 0 ? (
            <p className="mt-5 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center text-sm text-muted sm:p-6">
              No withdrawal requests.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {withdrawalRequestRows.map((r) => (
                <div key={String(r.id)} className="rounded-xl border border-line bg-white/[0.02] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <p className="font-medium text-fg">
                      #{String(r.id)} · {who(r.user_id)}
                    </p>
                    <p className="text-mint">
                      {Number(r.amount_credits).toLocaleString()} BVcredit (${(Number(r.amount_credits) / 100).toFixed(2)})
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-faint">
                    {fmtDate(r.created_at)} {r.ref ? `· ref ${String(r.ref)}` : ""}
                  </p>
                  <div className="mt-3">
                    <WithdrawalRequestDecisionForm requestId={Number(r.id)} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Managed trading</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Managed withdrawals</h2>
          {managedWithdrawalRows.length === 0 ? (
            <p className="mt-5 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center text-sm text-muted sm:p-6">
              No managed withdrawals.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {managedWithdrawalRows.map((r) => (
                <div key={String(r.id)} className="rounded-xl border border-line bg-white/[0.02] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <p className="font-medium text-fg">
                      #{String(r.id)} · {who(r.user_id)}
                    </p>
                    <p className="text-mint">
                      {Number(r.amount_credits).toLocaleString()} BVcredit (${(Number(r.amount_credits) / 100).toFixed(2)})
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-faint">{fmtDate(r.created_at)}</p>
                  <div className="mt-3">
                    <ManagedWithdrawalDecisionForm withdrawalId={Number(r.id)} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <p className="label">Managed trading</p>
        <h2 className="mt-2 font-display text-xl font-semibold text-white">Add managed PnL entry</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Net PnL (after platform share) is credited to or debited from the Trading wallet and recorded in the
          ledger as <code>trading_pnl</code>.
        </p>
        <div className="mt-5 w-full min-w-0 max-w-2xl">
          <ManagedPnlForm />
        </div>

        {pnlRows.length > 0 && (
          <><p className="mt-6 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
          <div className="mt-2 w-full max-w-full overflow-x-auto sm:mt-6">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                  <th className="pb-3 pr-4 font-semibold">Date</th>
                  <th className="pb-3 pr-4 font-semibold">Member</th>
                  <th className="pb-3 pr-4 font-semibold">Period</th>
                  <th className="pb-3 pr-4 font-semibold">Gross USD</th>
                  <th className="pb-3 pr-4 font-semibold">Share %</th>
                  <th className="pb-3 pr-4 font-semibold">Fee USD</th>
                  <th className="pb-3 pr-4 font-semibold">Net USD</th>
                  <th className="pb-3 pr-4 font-semibold">Net BVcredit</th>
                  <th className="pb-3 font-semibold">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pnlRows.map((r) => (
                  <tr key={String(r.id)}>
                    <td className="py-3 pr-4 text-muted whitespace-nowrap">{fmtDate(r.created_at)}</td>
                    <td className="py-3 pr-4 text-fg">{who(r.user_id)}</td>
                    <td className="py-3 pr-4 text-muted">{String(r.period_label ?? "—")}</td>
                    <td className="py-3 pr-4 text-fg">{Number(r.gross_pnl_usd).toFixed(2)}</td>
                    <td className="py-3 pr-4 text-muted">{Number(r.platform_share_pct).toFixed(2)}%</td>
                    <td className="py-3 pr-4 text-muted">{Number(r.platform_fee_usd).toFixed(2)}</td>
                    <td className={`py-3 pr-4 font-medium ${Number(r.net_pnl_usd) >= 0 ? "text-mint" : "text-[#ff9aaa]"}`}>
                      {Number(r.net_pnl_usd) >= 0 ? "+" : ""}
                      {Number(r.net_pnl_usd).toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 text-fg">{Number(r.net_pnl_credits).toLocaleString()}</td>
                    <td className="py-3 text-muted">{String(r.note ?? "—")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div></>
        )}
      </section>

      <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="label">Affiliate</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Affiliate Settings</h2>
          </div>
          <span className="shrink-0 rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-xs text-faint">
            {referralRows.length} referral(s) · {affiliateCommissionRows.length} commission(s)
          </span>
        </div>
        <div className="mt-5 w-full min-w-0 max-w-4xl">
          <AffiliateSettingsForm settings={affiliateSettingsValues} />
        </div>

        <div className="mt-7">
          <p className="label">Commission Overview</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-white/[0.02] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Total Referrals</p>
              <p className="mt-2 font-display text-2xl font-bold text-white">{referralRows.length}</p>
            </div>
            <div className="rounded-xl border border-line bg-white/[0.02] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                Credited Commissions
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-white">
                {affiliateCommissionRows.filter((c) => String(c.status) === "credited").length}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-white/[0.02] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Total Commission</p>
              <p className="mt-2 font-display text-2xl font-bold text-mint">
                {affiliateCommissionRows
                  .filter((c) => String(c.status) === "credited")
                  .reduce((sum, c) => sum + Number(c.credited_credits ?? c.commission_credits ?? 0), 0)
                  .toLocaleString()}{" "}
                <span className="text-sm font-medium text-muted">BVcredit</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-7">
          <p className="label">Top Affiliates</p>
          {topAffiliates.length === 0 ? (
            <p className="mt-4 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center text-sm text-muted sm:p-6">
              No affiliates with referrals or commissions yet.
            </p>
          ) : (
            <><p className="mt-4 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
            <div className="mt-2 w-full max-w-full overflow-x-auto sm:mt-4">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                    <th className="pb-3 pr-4 font-semibold">Affiliate</th>
                    <th className="pb-3 pr-4 font-semibold">Code</th>
                    <th className="pb-3 pr-4 font-semibold">Referred</th>
                    <th className="pb-3 pr-4 font-semibold">Total Commission</th>
                    <th className="pb-3 pr-4 font-semibold">Status</th>
                    <th className="pb-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {topAffiliates.map((a) => (
                    <tr key={a.profileId}>
                      <td className="py-3 pr-4 text-fg">{a.name}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-mint">{a.code}</td>
                      <td className="py-3 pr-4 text-fg">{a.referrals}</td>
                      <td className="py-3 pr-4 text-mint">
                        {a.credits.toLocaleString()} BVcredit (${(a.credits / 100).toFixed(2)})
                      </td>
                      <td className="py-3 pr-4">
                        <span className={statusBadge(a.status)}>{a.status}</span>
                      </td>
                      <td className="py-3">
                        <AffiliateStatusForm profileId={a.profileId} status={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div></>
          )}
        </div>
      </section>

      <section className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
        <p className="label">Security</p>
        <h2 className="mt-2 font-display text-xl font-semibold text-white">Admin audit log</h2>
        {auditRows.length === 0 ? (
          <p className="mt-5 w-full max-w-full whitespace-normal break-words rounded-xl border border-dashed border-line-strong bg-white/[0.02] p-4 text-center text-sm text-muted sm:p-6">
            No audit records yet.
          </p>
        ) : (
          <><p className="mt-5 text-[11px] text-faint sm:hidden">Swipe horizontally to view all columns →</p>
          <div className="mt-2 w-full max-w-full overflow-x-auto sm:mt-5">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-[0.14em] text-faint">
                  <th className="pb-3 pr-4 font-semibold">Date</th>
                  <th className="pb-3 pr-4 font-semibold">Admin</th>
                  <th className="pb-3 pr-4 font-semibold">Action</th>
                  <th className="pb-3 pr-4 font-semibold">Target</th>
                  <th className="pb-3 font-semibold">Payload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {auditRows.map((r) => (
                  <tr key={String(r.id)}>
                    <td className="py-3 pr-4 text-muted whitespace-nowrap">{fmtDate(r.created_at)}</td>
                    <td className="py-3 pr-4 text-fg">{who(r.admin_id)}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full border border-line bg-white/[0.04] px-2 py-0.5 text-xs text-muted">
                        {String(r.action)}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-muted">
                      {String(r.target_type ?? "—")} #{String(r.target_id ?? "—")}
                    </td>
                    <td className="max-w-[320px] truncate py-3 font-mono text-xs text-faint">
                      {JSON.stringify(r.payload ?? {})}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div></>
        )}
      </section>
    </div>
  );
}
