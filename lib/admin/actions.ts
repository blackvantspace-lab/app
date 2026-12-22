"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getProfile, getUser, isAdminUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

export type AdminActionState = { error?: string; message?: string };

type AdminCtx = { user: User; admin: SupabaseClient } | { error: string };

async function requireAdminForAction(): Promise<AdminCtx> {
  const user = await getUser();
  if (!user) return { error: "Sesi tidak sah. Sila log masuk semula." };
  const profile = await getProfile();
  if (!isAdminUser(user, profile)) return { error: "Akses admin diperlukan." };
  const admin = createAdminClient();
  if (!admin) {
    return { error: "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi pada server." };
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
  if (!Number.isInteger(orderId) || orderId <= 0) return { error: "ID order tidak sah." };

  const { data: order, error: orderErr } = await admin
    .from("topup_orders")
    .select("id, user_id, status, usd_amount, credits_amount, amount_money, credits")
    .eq("id", orderId)
    .maybeSingle();
  if (orderErr || !order) return { error: "Order top-up tidak dijumpai." };
  if (order.status !== "pending_verification" && order.status !== "pending") {
    return { error: `Order berstatus '${order.status}' tidak boleh diluluskan.` };
  }

  const credits = Math.round(
    Number(
      order.credits_amount ??
        Math.round(Number(order.usd_amount ?? order.amount_money ?? 0) * 100),
    ),
  );
  if (!Number.isFinite(credits) || credits <= 0) return { error: "Jumlah kredit tidak sah." };

  const { error: creditErr } = await admin.rpc("credit_wallet", {
    p_user_id: order.user_id,
    p_wallet_type: "main",
    p_amount: credits,
    p_entry_type: "topup",
    p_idempotency_key: `topup:${orderId}:credit`,
    p_ref_type: "topup_order",
    p_ref_id: String(orderId),
  });
  if (creditErr) return { error: `Gagal kredit wallet: ${creditErr.message}` };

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
  if (updateErr) return { error: `Gagal kemaskini order: ${updateErr.message}` };

  await writeAudit(admin, user.id, "approve_topup", "topup_order", orderId, {
    user_id: order.user_id,
    credits,
  });
  revalidateAdmin();
  return { message: `Top-up #${orderId} diluluskan (${credits} BVcredit ke Main).` };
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
  if (!Number.isInteger(orderId) || orderId <= 0) return { error: "ID order tidak sah." };

  const { data: order, error: orderErr } = await admin
    .from("topup_orders")
    .select("id, user_id, status")
    .eq("id", orderId)
    .maybeSingle();
  if (orderErr || !order) return { error: "Order top-up tidak dijumpai." };
  if (order.status !== "pending_verification" && order.status !== "pending") {
    return { error: `Order berstatus '${order.status}' tidak boleh ditolak.` };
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
  if (updateErr) return { error: `Gagal kemaskini order: ${updateErr.message}` };

  await writeAudit(admin, user.id, "reject_topup", "topup_order", orderId, {
    user_id: order.user_id,
    note,
  });
  revalidateAdmin();
  return { message: `Top-up #${orderId} ditolak.` };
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
  if (!Number.isInteger(id) || id <= 0) return { error: "ID withdrawal tidak sah." };
  if (decision !== "paid" && decision !== "rejected") return { error: "Keputusan tidak sah." };

  const { data: row, error: rowErr } = await admin
    .from("managed_withdrawals")
    .select("id, user_id, amount_credits, status")
    .eq("id", id)
    .maybeSingle();
  if (rowErr || !row) return { error: "Rekod withdrawal tidak dijumpai." };
  if (row.status !== "pending") return { error: `Withdrawal berstatus '${row.status}'.` };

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
            ? "Baki wallet Trading tidak mencukupi untuk bayaran withdrawal ini."
            : `Gagal debit wallet Trading: ${debitErr.message}`,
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
  if (updateErr) return { error: `Gagal kemaskini withdrawal: ${updateErr.message}` };

  await writeAudit(admin, user.id, `managed_withdrawal_${decision}`, "managed_withdrawal", id, {
    user_id: row.user_id,
    amount_credits: row.amount_credits,
    ref,
  });
  revalidateAdmin();
  return { message: `Managed withdrawal #${id} ditanda ${decision}.` };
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

  if (!email) return { error: "Email member diperlukan." };
  if (!Number.isFinite(grossRaw)) return { error: "Gross PnL USD tidak sah." };
  if (!Number.isFinite(pctRaw) || pctRaw < 0 || pctRaw > 100) {
    return { error: "Platform share % mesti antara 0 dan 100." };
  }

  // Find member by email.
  let targetUser: { id: string; email?: string } | null = null;
  let page = 1;
  while (true) {
    const { data: listed, error: listErr } = await admin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (listErr) return { error: `Gagal semak pengguna: ${listErr.message}` };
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
  if (!targetUser) return { error: `Pengguna ${email} tidak dijumpai.` };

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
    if (accErr || !created) return { error: `Gagal cipta managed account: ${accErr?.message ?? ""}` };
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
  if (entryErr || !entry) return { error: `Gagal simpan PnL: ${entryErr?.message ?? ""}` };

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
            ? "Baki wallet Trading tidak mencukupi untuk PnL negatif."
            : `Gagal kemaskini ledger Trading: ${ledgerErr.message}`,
      };
    }
  }

  await writeAudit(admin, user.id, "add_managed_pnl", "managed_pnl_entry", entry.id, {
    user_id: targetUser.id,
    gross_pnl_usd: gross,
    platform_share_pct: pctRaw,
    platform_fee_usd: fee,
    net_pnl_usd: net,
    net_pnl_credits: netCredits,
  });
  revalidateAdmin();
  return {
    message: `PnL ${email} direkod: net ${net >= 0 ? "+" : ""}${net} USD (${netCredits} BVcredit).`,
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
  if (!Number.isInteger(id) || id <= 0) return { error: "ID request tidak sah." };
  if (decision !== "paid" && decision !== "rejected") return { error: "Keputusan tidak sah." };

  const { data: row, error: rowErr } = await admin
    .from("withdrawal_requests")
    .select("id, user_id, amount_credits, status")
    .eq("id", id)
    .maybeSingle();
  if (rowErr || !row) return { error: "Rekod withdrawal tidak dijumpai." };
  if (row.status !== "pending") return { error: `Request berstatus '${row.status}'.` };

  if (decision === "paid") {
    const { error: debitErr } = await admin.rpc("debit_wallet", {
      p_user_id: row.user_id,
      p_wallet_type: "main",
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
            ? "Baki wallet Main tidak mencukupi."
            : `Gagal debit wallet Main: ${debitErr.message}`,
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
  if (updateErr) return { error: `Gagal kemaskini request: ${updateErr.message}` };

  await writeAudit(admin, user.id, `withdrawal_request_${decision}`, "withdrawal_request", id, {
    user_id: row.user_id,
    amount_credits: row.amount_credits,
    ref,
  });
  revalidateAdmin();
  return { message: `Withdrawal request #${id} ditanda ${decision}.` };
}
