"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getProfile, getUser, isAdminUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminActionState = { error?: string; message?: string };

type AdminCtx = { user: User; admin: SupabaseClient } | { error: string };

async function requireAdminForAction(): Promise<AdminCtx> {
  const user = await getUser();
  if (!user) return { error: "Invalid session. Please sign in again." };
  const profile = await getProfile();
  if (!isAdminUser(user, profile)) return { error: "Admin access required." };
  const admin = createAdminClient();
  if (!admin) {
    return { error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server." };
  }
  return { user, admin };
}

async function writeAudit(
  admin: SupabaseClient,
  adminId: string,
  action: string,
  targetType: string,
  targetId: string | number,
  payload: Record<string, unknown>,
) {
  await admin.from("admin_audit_log").insert({
    admin_id: adminId,
    action,
    target_type: targetType,
    target_id: String(targetId),
    payload,
  });
}

function revalidateAdmin() {
  revalidatePath("/members/admin");
  revalidatePath("/members");
  revalidatePath("/members/wallet");
  revalidatePath("/members/trading");
  revalidatePath("/members/transactions");
}

export async function approveTopupAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const orderId = Number(formData.get("orderId"));
  if (!Number.isInteger(orderId) || orderId <= 0) return { error: "Invalid order ID." };

  const { data: order, error: orderErr } = await admin
    .from("topup_orders")
    .select("id, user_id, status, usd_amount, credits_amount, amount_money, credits")
    .eq("id", orderId)
    .maybeSingle();
  if (orderErr || !order) return { error: "Top-up order not found." };
  if (order.status !== "pending_verification" && order.status !== "pending") {
    return { error: `Order with status '${order.status}' cannot be approved.` };
  }

  const credits = Math.round(
    Number(
      order.credits_amount ??
        Math.round(Number(order.usd_amount ?? order.amount_money ?? 0) * 100),
    ),
  );
  if (!Number.isFinite(credits) || credits <= 0) return { error: "Invalid BVcredit amount." };

  // Minimum top-up enforced from platform_settings (1 USD = 100 BVcredit).
  const { data: platformSettings } = await admin
    .from("platform_settings")
    .select("min_topup_credits")
    .eq("id", 1)
    .maybeSingle();
  const minTopupCredits = Number(platformSettings?.min_topup_credits ?? 100);
  const effectiveMin = Number.isFinite(minTopupCredits) && minTopupCredits > 0 ? minTopupCredits : 100;
  if (credits < effectiveMin) {
    return {
      error: `Top-up is below the approved minimum (${effectiveMin.toLocaleString()} BVcredit = $${(effectiveMin / 100).toFixed(2)} USD) and cannot be approved.`,
    };
  }

  const { error: creditErr } = await admin.rpc("credit_wallet", {
    p_user_id: order.user_id,
    p_wallet_type: "main",
    p_amount: credits,
    p_entry_type: "topup",
    p_idempotency_key: `topup:${orderId}:credit`,
    p_ref_type: "topup_order",
    p_ref_id: String(orderId),
  });
  if (creditErr) return { error: `Failed to credit wallet: ${creditErr.message}` };

  const { error: updateErr } = await admin
    .from("topup_orders")
    .update({
      status: "paid",
      credits_amount: credits,
      verified_by: user.id,
      verified_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);
  if (updateErr) return { error: `Failed to update order: ${updateErr.message}` };

  const { error: commissionErr } = await admin.rpc("record_affiliate_commission", {
    p_referred_user_id: order.user_id,
    p_source_type: "topup",
    p_source_ref_id: String(orderId),
    p_base_credits: credits,
    p_idempotency_key: `aff:topup:${orderId}`,
  });

  await writeAudit(admin, user.id, "approve_topup", "topup_order", orderId, {
    user_id: order.user_id,
    credits,
    affiliate_commission_error: commissionErr?.message ?? null,
  });
  revalidateAdmin();
  return {
    message: `Top-up #${orderId} approved (${credits} BVcredit to Main).${
      commissionErr ? " Affiliate commission needs review." : ""
    }`,
  };
}

export async function rejectTopupAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const orderId = Number(formData.get("orderId"));
  const note = String(formData.get("note") ?? "").trim() || null;
  if (!Number.isInteger(orderId) || orderId <= 0) return { error: "Invalid order ID." };

  const { data: order, error: orderErr } = await admin
    .from("topup_orders")
    .select("id, user_id, status")
    .eq("id", orderId)
    .maybeSingle();
  if (orderErr || !order) return { error: "Top-up order not found." };
  if (order.status !== "pending_verification" && order.status !== "pending") {
    return { error: `Order with status '${order.status}' cannot be rejected.` };
  }

  const { error: updateErr } = await admin
    .from("topup_orders")
    .update({
      status: "rejected",
      note,
      verified_by: user.id,
      verified_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", orderId);
  if (updateErr) return { error: `Failed to update order: ${updateErr.message}` };

  await writeAudit(admin, user.id, "reject_topup", "topup_order", orderId, {
    user_id: order.user_id,
    note,
  });
  revalidateAdmin();
  return { message: `Top-up #${orderId} rejected.` };
}

export async function processManagedWithdrawalAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const id = Number(formData.get("withdrawalId"));
  const decision = String(formData.get("decision") ?? "");
  const ref = String(formData.get("ref") ?? "").trim() || null;
  if (!Number.isInteger(id) || id <= 0) return { error: "Invalid withdrawal ID." };
  if (decision !== "paid" && decision !== "rejected") return { error: "Invalid decision." };

  const { data: row, error: rowErr } = await admin
    .from("managed_withdrawals")
    .select("id, user_id, amount_credits, status")
    .eq("id", id)
    .maybeSingle();
  if (rowErr || !row) return { error: "Withdrawal record not found." };
  if (row.status !== "pending") return { error: `Withdrawal has status '${row.status}'.` };
  // Managed withdrawals are Trading Wallet only (BVsmart Trading managed pilot).

  if (decision === "paid") {
    const { error: debitErr } = await admin.rpc("debit_wallet", {
      p_user_id: row.user_id,
      p_wallet_type: "trading",
      p_amount: Number(row.amount_credits),
      p_entry_type: "withdrawal",
      p_idempotency_key: `managed_withdrawal:${id}:paid`,
      p_ref_type: "managed_withdrawal",
      p_ref_id: String(id),
    });
    if (debitErr) {
      return {
        error:
          debitErr.message === "insufficient_credits"
            ? "Trading wallet balance is insufficient for this withdrawal."
            : `Failed to debit Trading wallet: ${debitErr.message}`,
      };
    }
  }

  const { error: updateErr } = await admin
    .from("managed_withdrawals")
    .update({
      status: decision,
      ref,
      processed_by: user.id,
      processed_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (updateErr) return { error: `Failed to update withdrawal: ${updateErr.message}` };

  await writeAudit(admin, user.id, `managed_withdrawal_${decision}`, "managed_withdrawal", id, {
    user_id: row.user_id,
    amount_credits: row.amount_credits,
    ref,
  });
  revalidateAdmin();
  return { message: `Managed withdrawal #${id} marked as ${decision}.` };
}

export async function addManagedPnlAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const periodLabel = String(formData.get("periodLabel") ?? "").trim() || "Manual entry";
  const grossRaw = Number(formData.get("grossPnlUsd"));
  const pctRaw = Number(formData.get("platformSharePct") ?? 30);
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!email) return { error: "Member email is required." };
  if (!Number.isFinite(grossRaw)) return { error: "Invalid Gross PnL USD." };
  if (!Number.isFinite(pctRaw) || pctRaw < 0 || pctRaw > 100) {
    return { error: "Platform share % must be between 0 and 100." };
  }

  // Find member by email.
  let targetUser: { id: string; email?: string } | null = null;
  let page = 1;
  while (true) {
    const { data: listed, error: listErr } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (listErr) return { error: `Failed to check user: ${listErr.message}` };
    const users = listed?.users ?? [];
    const found = users.find(
      (u: { id: string; email?: string | null }) => (u.email ?? "").toLowerCase() === email,
    );
    if (found) {
      targetUser = { id: found.id, email: found.email };
      break;
    }
    if (users.length < 1000) break;
    page++;
  }
  if (!targetUser) return { error: `User ${email} not found.` };

  // Ensure managed account exists.
  let { data: account } = await admin
    .from("managed_accounts")
    .select("id, principal_credits, platform_share_pct, status")
    .eq("user_id", targetUser.id)
    .maybeSingle();
  if (!account) {
    const { data: created, error: accErr } = await admin
      .from("managed_accounts")
      .insert({
        user_id: targetUser.id,
        principal_credits: 0,
        platform_share_pct: pctRaw,
        status: "active",
      })
      .select("id, principal_credits, platform_share_pct, status")
      .single();
    if (accErr || !created) return { error: `Failed to create managed account: ${accErr?.message ?? ""}` };
    account = created;
  }

  const gross = Math.round(grossRaw * 100) / 100;
  const fee = gross > 0 ? Math.round(gross * (pctRaw / 100) * 100) / 100 : 0;
  const net = Math.round((gross - fee) * 100) / 100;
  const netCredits = Math.round(net * 100);

  const { data: entry, error: entryErr } = await admin
    .from("managed_pnl_entries")
    .insert({
      account_id: account.id,
      user_id: targetUser.id,
      period_label: periodLabel,
      gross_pnl_usd: gross,
      platform_share_pct: pctRaw,
      platform_fee_usd: fee,
      net_pnl_usd: net,
      net_pnl_credits: netCredits,
      note,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (entryErr || !entry) return { error: `Failed to save PnL: ${entryErr?.message ?? ""}` };

  // Apply to Trading wallet ledger (positive -> credit, negative -> debit).
  if (netCredits !== 0) {
    const abs = Math.abs(netCredits);
    const idem = `managed_pnl:${entry.id}`;
    const { error: ledgerErr } =
      netCredits > 0
        ? await admin.rpc("credit_wallet", {
            p_user_id: targetUser.id,
            p_wallet_type: "trading",
            p_amount: abs,
            p_entry_type: "trading_pnl",
            p_idempotency_key: idem,
            p_ref_type: "managed_pnl_entry",
            p_ref_id: String(entry.id),
          })
        : await admin.rpc("debit_wallet", {
            p_user_id: targetUser.id,
            p_wallet_type: "trading",
            p_amount: abs,
            p_entry_type: "trading_pnl",
            p_idempotency_key: idem,
            p_ref_type: "managed_pnl_entry",
            p_ref_id: String(entry.id),
          });
    if (ledgerErr) {
      await admin.from("managed_pnl_entries").delete().eq("id", entry.id);
      return {
        error:
          ledgerErr.message === "insufficient_credits"
            ? "Trading wallet balance is insufficient for negative PnL."
            : `Failed to update Trading ledger: ${ledgerErr.message}`,
      };
    }
  }

  let tradingCommissionError: string | null = null;
  if (fee > 0) {
    const { error: commissionErr } = await admin.rpc("record_affiliate_commission", {
      p_referred_user_id: targetUser.id,
      p_source_type: "trading_fee",
      p_source_ref_id: String(entry.id),
      p_base_credits: Math.round(fee * 100),
      p_idempotency_key: `aff:trading_fee:${entry.id}`,
    });
    tradingCommissionError = commissionErr?.message ?? null;
  }

  await writeAudit(admin, user.id, "add_managed_pnl", "managed_pnl_entry", entry.id, {
    user_id: targetUser.id,
    gross_pnl_usd: gross,
    platform_share_pct: pctRaw,
    platform_fee_usd: fee,
    net_pnl_usd: net,
    net_pnl_credits: netCredits,
    affiliate_commission_error: tradingCommissionError,
  });
  revalidateAdmin();
  return {
    message: `PnL recorded for ${email}: net ${net >= 0 ? "+" : ""}${net} USD (${netCredits} BVcredit).`,
  };
}

export async function processWithdrawalRequestAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const id = Number(formData.get("requestId"));
  const decision = String(formData.get("decision") ?? "");
  const ref = String(formData.get("ref") ?? "").trim() || null;
  if (!Number.isInteger(id) || id <= 0) return { error: "Invalid request ID." };
  if (decision !== "paid" && decision !== "rejected") return { error: "Invalid decision." };

  const { data: row, error: rowErr } = await admin
    .from("withdrawal_requests")
    .select("id, user_id, wallet_type, amount_credits, status")
    .eq("id", id)
    .maybeSingle();
  if (rowErr || !row) return { error: "Withdrawal record not found." };
  if (row.status !== "pending") return { error: `Request has status '${row.status}'.` };

  if (decision === "paid") {
    // BVcredit is non-withdrawable from Main / Analysis / Plug-in wallets.
    // Only the BVsmart Trading Wallet (Managed Pilot) allows withdrawals.
    if (String(row.wallet_type ?? "main") !== "trading") {
      return {
        error:
          "BVcredit is non-withdrawable from Main / Analysis / Plug-in wallets. Only BVsmart Trading Wallet withdrawals (Managed Pilot) are allowed — reject this request instead.",
      };
    }
    const { error: debitErr } = await admin.rpc("debit_wallet", {
      p_user_id: row.user_id,
      p_wallet_type: "trading",
      p_amount: Number(row.amount_credits),
      p_entry_type: "withdrawal",
      p_idempotency_key: `withdrawal_request:${id}:paid`,
      p_ref_type: "withdrawal_request",
      p_ref_id: String(id),
    });
    if (debitErr) {
      return {
        error:
          debitErr.message === "insufficient_credits"
            ? "Trading wallet balance is insufficient."
            : `Failed to debit Trading wallet: ${debitErr.message}`,
      };
    }
  }

  const { error: updateErr } = await admin
    .from("withdrawal_requests")
    .update({
      status: decision,
      ref,
      processed_by: user.id,
      processed_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (updateErr) return { error: `Failed to update request: ${updateErr.message}` };

  await writeAudit(admin, user.id, `withdrawal_request_${decision}`, "withdrawal_request", id, {
    user_id: row.user_id,
    amount_credits: row.amount_credits,
    ref,
  });
  revalidateAdmin();
  return { message: `Withdrawal request #${id} marked as ${decision}.` };
}


export async function updateAffiliateSettingsAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const topupPct = Number(formData.get("topupPct"));
  const pluginPct = Number(formData.get("pluginPct"));
  const tradingPct = Number(formData.get("tradingPct"));
  const aiPct = Number(formData.get("aiPct"));
  const cookieDays = Math.floor(Number(formData.get("cookieDays")));
  const active = formData.get("active") === "on" || formData.get("active") === "true";

  for (const [label, value] of [
    ["Top-up %", topupPct],
    ["Plug-in fee %", pluginPct],
    ["Trading fee %", tradingPct],
    ["AI usage %", aiPct],
  ] as const) {
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      return { error: `${label} must be between 0 and 100.` };
    }
  }
  if (!Number.isFinite(cookieDays) || cookieDays < 1 || cookieDays > 365) {
    return { error: "Cookie days must be between 1 and 365." };
  }

  const { data: before } = await admin
    .from("affiliate_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  const { error: updateErr } = await admin
    .from("affiliate_settings")
    .upsert({
      id: 1,
      topup_commission_pct: topupPct,
      plugin_fee_commission_pct: pluginPct,
      trading_fee_commission_pct: tradingPct,
      ai_usage_commission_pct: aiPct,
      cookie_days: cookieDays,
      active,
      updated_at: new Date().toISOString(),
    });
  if (updateErr) return { error: `Failed to update affiliate settings: ${updateErr.message}` };

  await writeAudit(admin, user.id, "update_affiliate_settings", "affiliate_settings", 1, {
    before: before ?? null,
    after: {
      topup_commission_pct: topupPct,
      plugin_fee_commission_pct: pluginPct,
      trading_fee_commission_pct: tradingPct,
      ai_usage_commission_pct: aiPct,
      cookie_days: cookieDays,
      active,
    },
  });
  revalidateAdmin();
  revalidatePath("/members/affiliate");
  return { message: "Affiliate settings updated." };
}

export async function setAffiliateStatusAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const profileId = String(formData.get("profileId") ?? "").trim();
  const status = String(formData.get("status") ?? "");
  if (!profileId) return { error: "Invalid profile." };
  if (status !== "active" && status !== "suspended") return { error: "Invalid status." };

  const { error: updateErr } = await admin
    .from("profiles")
    .update({ affiliate_status: status })
    .eq("id", profileId);
  if (updateErr) return { error: `Failed to update affiliate status: ${updateErr.message}` };

  await writeAudit(admin, user.id, `affiliate_status_${status}`, "profile", profileId, {
    affiliate_status: status,
  });
  revalidateAdmin();
  revalidatePath("/members/affiliate");
  return { message: `Affiliate status set to ${status}.` };
}

export async function adjustAffiliateCommissionAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const affiliateUserId = String(formData.get("affiliateUserId") ?? "").trim();
  const baseCredits = Number(formData.get("baseCredits"));
  const pct = Number(formData.get("pct") ?? 0);
  const note = String(formData.get("note") ?? "").trim() || null;
  if (!affiliateUserId) return { error: "Invalid affiliate." };
  if (!Number.isFinite(baseCredits) || baseCredits <= 0) {
    return { error: "Base BVcredit must be positive." };
  }
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    return { error: "Percentage must be between 0 and 100." };
  }

  // Manual adjustment: use baseCredits as direct commission credits, or compute pct if provided.
  const commissionCredits =
    pct > 0 ? Math.floor((baseCredits * pct) / 100) : Math.floor(baseCredits);
  if (commissionCredits <= 0) return { error: "Commission computed as 0." };

  const idemKey = `aff:manual:${affiliateUserId}:${Date.now()}`;
  const { data: profile, error: profErr } = await admin
    .from("profiles")
    .select("id, affiliate_status")
    .eq("id", affiliateUserId)
    .maybeSingle();
  if (profErr || !profile) return { error: "Affiliate profile not found." };
  if (profile.affiliate_status !== "active") {
    return { error: "Affiliate is suspended." };
  }

  const { error: creditErr } = await admin.rpc("credit_wallet", {
    p_user_id: affiliateUserId,
    p_wallet_type: "main",
    p_amount: commissionCredits,
    p_entry_type: "affiliate_commission",
    p_idempotency_key: idemKey,
    p_ref_type: "affiliate_manual",
    p_ref_id: affiliateUserId,
  });
  if (creditErr) return { error: `Failed to credit manual commission: ${creditErr.message}` };

  const { error: insertErr } = await admin.from("affiliate_commissions").insert({
    referrer_id: affiliateUserId,
    referred_user_id: affiliateUserId,
    source_type: "manual",
    source_ref_id: note ?? "manual-adjustment",
    base_credits: baseCredits,
    commission_pct: pct,
    commission_credits: commissionCredits,
    credited_credits: commissionCredits,
    status: "credited",
    idempotency_key: idemKey,
    credited_at: new Date().toISOString(),
  });
  if (insertErr) {
    // Ledger credit succeeded but commission row failed; record audit for manual follow-up.
    await writeAudit(admin, user.id, "manual_affiliate_adjustment_partial", "profile", affiliateUserId, {
      commission_credits: commissionCredits,
      idempotency_key: idemKey,
      error: insertErr.message,
    });
    return { error: `Credit succeeded but commission record failed: ${insertErr.message}` };
  }

  await writeAudit(admin, user.id, "manual_affiliate_adjustment", "profile", affiliateUserId, {
    base_credits: baseCredits,
    commission_pct: pct,
    commission_credits: commissionCredits,
    note,
  });
  revalidateAdmin();
  revalidatePath("/members/affiliate");
  return { message: `Manual commission of ${commissionCredits} BVcredit added.` };
}

/**
 * Credit Member Wallet Server Action.
 *
 * - requireAdmin() check (role='admin' or email in ADMIN_EMAILS).
 * - Looks up user_id by email (case-insensitive) via
 *   supabase.auth.admin.listUsers().
 * - Calls the credit_wallet(p_user_id, p_wallet_type, p_amount, ...) RPC with
 *   entry_type='adjustment', idempotency_key='admin_credit:<uuid>'.
 * - Records to admin_audit_log (admin_id, action='credit_member_wallet',
 *   target_type='user', target_id=user_id, payload jsonb {email, wallet_type, amount, note}).
 * - Revalidates /members/admin and shows a success alert.
 */
export async function creditMemberWalletAction(
  _prev: { error?: string; message?: string },
  formData: FormData,
): Promise<{ error?: string; message?: string }> {
  const ctx = await requireAdminForAction();
  if ("error" in ctx) return { error: ctx.error };
  const { user, admin } = ctx;

  const targetEmail = String(formData.get("targetEmail") ?? "").trim().toLowerCase();
  const targetWallet = String(formData.get("targetWallet") ?? "").trim();
  const amountRaw = formData.get("amount");
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!targetEmail) return { error: "Member email is required." };
  if (!targetWallet) return { error: "Target wallet type is required." };
  if (!amountRaw || typeof amountRaw !== "string") return { error: "Amount is required." };
  const amount = Number(amountRaw);
  if (!Number.isInteger(amount) || amount < 1) return { error: "Amount must be a positive integer (BVcredit)." };

  // Wallet type mapping (must match public.wallet_type enum values).
  const walletMap: Record<string, string> = {
    main: "main",
    analysis: "analysis",
    plugin: "plugin",
    trading: "trading",
  };
  const walletType = walletMap[targetWallet];
  if (!walletType) return { error: `Invalid wallet type: "${targetWallet}". Allowed: main, analysis, plugin, trading.` };

  // Look up user_id by email (case-insensitive).
  let targetUser: { id: string; email?: string } | null = null;
  let page = 1;
  const perPage = 1000;
  while (true) {
    const { data: listed, error: listErr } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (listErr) return { error: `Failed to list users: ${listErr.message}` };
    const users = listed?.users ?? [];
    const found = users.find(
      (u: { id: string; email?: string | null }) => (u.email ?? "").toLowerCase() === targetEmail,
    );
    if (found) {
      targetUser = { id: found.id, email: found.email };
      break;
    }
    if (users.length < perPage) break;
    page++;
  }
  if (!targetUser) return { error: `Member email "${targetEmail}" not found.` };

  const idempotencyKey = `admin_credit:${crypto.randomUUID()}`;

  // Call the credit_wallet RPC (service_role only).
  const { error: creditErr } = await admin.rpc("credit_wallet", {
    p_user_id: targetUser.id,
    p_wallet_type: walletType,
    p_amount: amount,
    p_entry_type: "adjustment",
    p_idempotency_key: idempotencyKey,
    p_ref_type: "admin_manual",
    p_ref_id: String(targetUser.id),
  });
  if (creditErr) return { error: `Failed to credit wallet: ${creditErr.message}` };

  // Write the audit log entry.
  await admin.from("admin_audit_log").insert({
    admin_id: user.id,
    action: "credit_member_wallet",
    target_type: "user",
    target_id: targetUser.id,
    payload: JSON.stringify({
      email: targetUser.email,
      wallet_type: walletType,
      amount,
      note,
    }),
  });

  revalidateAdmin();
  return {
    message: `Credited ${amount} BVcredit to ${targetWallet} wallet for ${targetUser.email ?? targetUser.id}.`,
  };
}
