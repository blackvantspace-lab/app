import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import crypto from "crypto";

/**
 * POST /api/wallet/withdraw  { "amount_credits": number, "payout_method": string, "payout_address": string }
 *
 * Creates a withdrawal request from the Bonus Wallet (withdrawable commissions
 * and bonuses). Deducts/locks the balance atomically via the service_role
 * `debit_wallet` RPC (which also writes a wallet_ledger entry), then inserts
 * a `bonus_withdrawals` record with status 'pending' for admin approval.
 *
 * Only the Bonus Wallet can be withdrawn from. Main / Analysis / Plug-in /
 * Trading balances are internal usage credit and cannot be withdrawn.
 */
const VALID_PAYOUT_METHODS: readonly string[] = ["crypto", "bank_transfer", "paypal"];

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = data.claims.sub as string;

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "withdraw_not_configured" }, { status: 500 });
  }

  let body: {
    amount_credits?: unknown;
    payout_method?: unknown;
    payout_address?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const amountRaw =
    typeof body.amount_credits === "string" ? Number(body.amount_credits) : body.amount_credits;
  const amount = typeof amountRaw === "number" ? amountRaw : NaN;
  const payoutMethod = typeof body.payout_method === "string" ? body.payout_method : "";
  const payoutAddress = typeof body.payout_address === "string" ? body.payout_address.trim() : "";

  if (!Number.isFinite(amount) || amount < 1 || !Number.isInteger(amount)) {
    return NextResponse.json(
      { error: "invalid_amount", message: "Enter a valid BVcredit amount (whole number >= 1)." },
      { status: 400 },
    );
  }
  if (!VALID_PAYOUT_METHODS.includes(payoutMethod)) {
    return NextResponse.json(
      { error: "invalid_payout_method", message: "Select a valid payout method." },
      { status: 400 },
    );
  }
  if (payoutAddress.length < 1 || payoutAddress.length > 255) {
    return NextResponse.json(
      { error: "invalid_payout_address", message: "Enter a valid payout address." },
      { status: 400 },
    );
  }

  const idempotencyKey = `wallet:withdraw:${userId}:${crypto.randomUUID()}`;

  // 1) Deduct from Bonus Wallet atomically (debit_wallet also writes wallet_ledger).
  const { data: debitResult, error: debitError } = await admin.rpc("debit_wallet", {
    p_user_id: userId,
    p_wallet_type: "bonus",
    p_amount: Math.round(amount),
    p_entry_type: "withdrawal",
    p_idempotency_key: idempotencyKey,
    p_ref_type: "bonus_withdrawal",
    p_ref_id: null,
  });

  if (debitError) {
    const detail = debitError.message ?? "";
    if (detail.includes("insufficient_credits")) {
      return NextResponse.json(
        { error: "insufficient_credits", message: "Bonus Wallet balance is insufficient." },
        { status: 400 },
      );
    }
    console.error("[wallet] debit_wallet (bonus withdrawal) failed:", detail);
    return NextResponse.json(
      { error: "withdraw_failed", message: "Withdrawal request could not be created. Please try again." },
      { status: 500 },
    );
  }

  // 2) Insert bonus_withdrawals record (pending admin approval).
  const { data: withdrawal, error: withdrawalError } = await admin
    .from("bonus_withdrawals")
    .insert({
      user_id: userId,
      amount_credits: Math.round(amount),
      status: "pending",
      payout_method: payoutMethod,
      payout_address: payoutAddress,
      idempotency_key: idempotencyKey,
    })
    .select("id, amount_credits, status, payout_method, payout_address, created_at")
    .single();

  if (withdrawalError) {
    // Rollback: the debit was already applied; we cannot easily undo here.
    // Log the inconsistency and alert via error response.
    console.error("[wallet] bonus_withdrawals insert failed after debit:", withdrawalError);
    return NextResponse.json(
      {
        error: "withdraw_record_failed",
        message: "Balance was deducted but withdrawal record could not be saved. Contact support.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    withdrawalId: withdrawal.id,
    amount_credits: withdrawal.amount_credits,
    status: withdrawal.status,
    payout_method: withdrawal.payout_method,
    payout_address: withdrawal.payout_address,
    created_at: withdrawal.created_at,
    message: "Withdrawal request submitted. Pending admin approval.",
  });
}
