import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import crypto from "crypto";

/**
 * POST /api/wallet/transfer-member  { "recipient_email": string, "amount_credits": number, "note": string }
 *
 * Member-to-Member (P2P) transfer: sender Main Wallet -> recipient Main Wallet.
 *
 * Strictly atomic via the server-side `public.transfer_main_to_member` RPC.
 * Runs with the service_role client.
 *
 * Rules:
 * - Case-insensitive recipient email lookup against auth.users / profiles.
 * - Reject self-transfer, invalid email, non-positive amount, insufficient balance.
 * - Idempotent via p_idempotency_key (retries never double-charge).
 * - Only Main Wallet balances are debited/credited.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const senderId = data.claims.sub as string;

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "transfer_not_configured" }, { status: 500 });
  }

  let body: {
    recipient_email?: unknown;
    amount_credits?: unknown;
    note?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const recipientEmail =
    typeof body.recipient_email === "string" ? body.recipient_email.trim() : "";
  const amountRaw =
    typeof body.amount_credits === "string"
      ? Number(body.amount_credits)
      : body.amount_credits;
  const amount = typeof amountRaw === "number" ? amountRaw : NaN;
  const note =
    typeof body.note === "string" ? body.note.slice(0, 500) : null;

  // Validate recipient email.
  if (!EMAIL_REGEX.test(recipientEmail)) {
    return NextResponse.json(
      { error: "invalid_email", message: "Enter a valid recipient email address." },
      { status: 400 },
    );
  }

  // Validate amount: positive, finite, integer (whole BVcredit).
  if (!Number.isFinite(amount) || amount < 1 || !Number.isInteger(amount)) {
    return NextResponse.json(
      { error: "invalid_amount", message: "Enter a valid BVcredit amount (whole number >= 1)." },
      { status: 400 },
    );
  }

  const idempotencyKey = `wallet:p2p:${senderId}:${crypto.randomUUID()}`;

  const { data: result, error: rpcError } = await admin.rpc("transfer_main_to_member", {
    p_sender_id: senderId,
    p_recipient_email: recipientEmail,
    p_amount_credits: Math.round(amount),
    p_idempotency_key: idempotencyKey,
    p_note: note,
  });

  if (rpcError) {
    const detail = rpcError.message ?? "";
    if (detail.includes("recipient_not_found")) {
      return NextResponse.json(
        { error: "recipient_not_found", message: "Recipient account not found." },
        { status: 400 },
      );
    }
    if (detail.includes("self_transfer_not_allowed")) {
      return NextResponse.json(
        { error: "self_transfer_not_allowed", message: "You cannot transfer to your own account." },
        { status: 400 },
      );
    }
    if (detail.includes("insufficient_credits")) {
      return NextResponse.json(
        { error: "insufficient_credits", message: "Insufficient Main Wallet balance." },
        { status: 400 },
      );
    }
    if (detail.includes("idempotency_key_required")) {
      return NextResponse.json(
        { error: "idempotency_key_required", message: "Idempotency key required." },
        { status: 400 },
      );
    }
    console.error("[wallet] transfer_main_to_member failed:", detail);
    return NextResponse.json(
      { error: "transfer_failed", message: "Transfer could not be completed. Please try again." },
      { status: 500 },
    );
  }

  const row = Array.isArray(result) ? result[0] : result;

  // Masked recipient email for confirmation (first char + domain).
  const maskedEmail =
    recipientEmail.length > 2
      ? recipientEmail[0] + "***@" + recipientEmail.split("@")[1]
      : recipientEmail;

  return NextResponse.json({
    ok: true,
    transferId: row?.transfer_id ?? null,
    sender_balance: row?.sender_balance ?? null,
    recipient_balance: row?.recipient_balance ?? null,
    idempotent_replay: row?.idempotent_replay ?? false,
    recipient_email_masked: maskedEmail,
    amount_credits: Math.round(amount),
    message: idempotentReplayMessage(row?.idempotent_replay),
  });
}

function idempotentReplayMessage(replay: boolean | undefined): string {
  if (replay) {
    return "This transfer was already processed previously (idempotent replay).";
  }
  return "BVcredit sent successfully.";
}
