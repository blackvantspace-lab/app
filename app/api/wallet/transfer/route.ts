import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import crypto from "crypto";

/**
 * POST /api/wallet/transfer  { "from_wallet": "main"|"analisis"|"plugin"|"trading"|"bonus", "to_wallet": "...", "amount_credits": number }
 *
 * Transfers BVcredit between a member's own wallets atomically via the
 * server-side `public.transfer_between_wallets` RPC (debit + credit +
 * wallet_ledger entries in one transaction, guarded by idempotency_key).
 * Runs with the service_role client so the atomic wallet updates succeed
 * even though clients have no direct wallet write policy.
 *
 * Directional rules enforced by the RPC:
 * - Transfers INTO bonus are rejected (top-up abuse prevention).
 * - Transfers FROM bonus TO main/analisis/plugin/trading are allowed.
 * - All other wallet-to-wallet transfers are allowed.
 */
const VALID_WALLETS: readonly string[] = ["main", "analisis", "plugin", "trading", "bonus"];

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = data.claims.sub as string;

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "transfer_not_configured" }, { status: 500 });
  }

  let body: { from_wallet?: unknown; to_wallet?: unknown; amount_credits?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const fromWallet = typeof body.from_wallet === "string" ? body.from_wallet : "";
  const toWallet = typeof body.to_wallet === "string" ? body.to_wallet : "";
  const amountRaw =
    typeof body.amount_credits === "string" ? Number(body.amount_credits) : body.amount_credits;
  const amount = typeof amountRaw === "number" ? amountRaw : NaN;

  if (!VALID_WALLETS.includes(fromWallet)) {
    return NextResponse.json({ error: "invalid_from_wallet", message: "Select a valid source wallet." }, { status: 400 });
  }
  if (!VALID_WALLETS.includes(toWallet)) {
    return NextResponse.json({ error: "invalid_to_wallet", message: "Select a valid destination wallet." }, { status: 400 });
  }
  if (fromWallet === toWallet) {
    return NextResponse.json(
      { error: "same_wallet", message: "Source and destination wallets must be different." },
      { status: 400 },
    );
  }
  if (!Number.isFinite(amount) || amount < 1 || !Number.isInteger(amount)) {
    return NextResponse.json(
      { error: "invalid_amount", message: "Enter a valid BVcredit amount (whole number >= 1)." },
      { status: 400 },
    );
  }

  const idempotencyKey = `wallet:transfer:${userId}:${crypto.randomUUID()}`;

  const { data: result, error: rpcError } = await admin.rpc("transfer_between_wallets", {
    p_user_id: userId,
    p_from: fromWallet,
    p_to: toWallet,
    p_amount: Math.round(amount),
    p_idempotency_key: idempotencyKey,
  });

  if (rpcError) {
    const detail = rpcError.message ?? "";
    if (detail.includes("bonus_wallet_no_inbound_transfer")) {
      return NextResponse.json(
        {
          error: "bonus_wallet_no_inbound_transfer",
          message: "Cannot transfer into Bonus Wallet. Bonuses are credited only by verified server-side events.",
        },
        { status: 400 },
      );
    }
    if (detail.includes("insufficient_credits")) {
      return NextResponse.json(
        { error: "insufficient_credits", message: "Source wallet balance is insufficient." },
        { status: 400 },
      );
    }
    if (detail.includes("same_wallet_not_allowed")) {
      return NextResponse.json(
        { error: "same_wallet", message: "Source and destination wallets must be different." },
        { status: 400 },
      );
    }
    console.error("[wallet] transfer_between_wallets failed:", detail);
    return NextResponse.json(
      { error: "transfer_failed", message: "Transfer could not be completed. Please try again." },
      { status: 500 },
    );
  }

  const row = Array.isArray(result) ? result[0] : result;
  return NextResponse.json({
    ok: true,
    transferId: row?.transfer_id ?? null,
    from_balance: row?.from_balance ?? null,
    to_balance: row?.to_balance ?? null,
    idempotent_replay: row?.idempotent_replay ?? false,
    message: "BVcredit transfer successful.",
  });
}
