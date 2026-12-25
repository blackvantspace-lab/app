import { NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/payment/webhook  (NOWPayments IPN)
 *
 * - Verifies HMAC-SHA512 signature (`x-nowpayments-sig`) using `crypto.timingSafeEqual`.
 * - Enforces idempotency via `public.processed_events` (provider, event_id).
 * - When `payment_status === "finished"`, credits BVcredit to the member's Main Wallet
 *   based on the ORIGINAL `credits_amount` in `topup_orders` (not the raw amount after
 *   fee), so a net $1 top-up credits exactly 100 BVcredit.
 * - Server-only: uses the service_role client (credit_wallet / processed_events are
 *   service_role-only; clients have no write access).
 */
const PROVIDER = "nowpayments";

export async function POST(request: Request) {
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "webhook_not_configured" }, { status: 500 });
  }

  const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!ipnSecret) {
    return NextResponse.json({ error: "webhook_not_configured" }, { status: 500 });
  }

  // 1. Verify HMAC-SHA512 signature.
  const signature = request.headers.get("x-nowpayments-sig");
  if (!signature) {
    return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  }

  const rawBody = await request.text();
  const expected = crypto.createHmac("sha512", ipnSecret).update(rawBody).digest("hex");

  const expectedBuf = Buffer.from(expected, "hex");
  const sigBuf = Buffer.from(signature, "hex");
  let signatureValid = false;
  if (expectedBuf.length === sigBuf.length && sigBuf.length > 0) {
    signatureValid = crypto.timingSafeEqual(expectedBuf, sigBuf);
  }
  if (!signatureValid) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  // 2. Parse payload.
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const eventId = String(payload["payment_id"] ?? payload["order_id"] ?? "");
  const orderIdRaw = payload["order_id"];
  const paymentStatus = String(payload["payment_status"] ?? "");

  if (!eventId) {
    return NextResponse.json({ error: "missing_event_id" }, { status: 400 });
  }

  // 3. Idempotency: skip already-processed events.
  const { data: existing } = await admin
    .from("processed_events")
    .select("id")
    .eq("provider", PROVIDER)
    .eq("event_id", eventId)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({ ok: true, duplicate: true }, { status: 200 });
  }

  const recordEvent = async () => {
    await admin.from("processed_events").insert({
      provider: PROVIDER,
      event_id: eventId,
      event_type: paymentStatus || "unknown",
      payload,
    });
  };

  // 4. Only "finished" payments credit the wallet.
  if (paymentStatus !== "finished") {
    await recordEvent();
    return NextResponse.json({ ok: true, status: paymentStatus }, { status: 200 });
  }

  // 5. Look up the top-up order by the merchant order_id sent to NOWPayments.
  const orderId = Number(orderIdRaw);
  if (!Number.isFinite(orderId)) {
    await recordEvent();
    return NextResponse.json({ error: "missing_order_id" }, { status: 400 });
  }

  const { data: order, error: orderError } = await admin
    .from("topup_orders")
    .select("id, user_id, credits_amount, status")
    .eq("id", orderId)
    .maybeSingle();

  if (orderError || !order) {
    await recordEvent();
    return NextResponse.json({ error: "order_not_found" }, { status: 404 });
  }

  if (order.status === "paid") {
    await recordEvent();
    return NextResponse.json({ ok: true, already_paid: true }, { status: 200 });
  }

  // 6. Credit Main Wallet with the ORIGINAL credits_amount (net, before fee).
  const creditsAmount = Number(order.credits_amount ?? 0);
  if (!Number.isFinite(creditsAmount) || creditsAmount <= 0) {
    await recordEvent();
    return NextResponse.json({ error: "invalid_credits" }, { status: 400 });
  }

  const idempotencyKey = `topup:nowpayments:${eventId}`;
  const { error: creditError } = await admin.rpc("credit_wallet", {
    p_user_id: order.user_id,
    p_wallet_type: "main",
    p_amount: Math.round(creditsAmount),
    p_entry_type: "topup",
    p_idempotency_key: idempotencyKey,
    p_ref_type: "topup_order",
    p_ref_id: String(order.id),
  });

  if (creditError) {
    // Record the event so a permanent failure isn't retried endlessly; credit_wallet
    // itself is idempotent, so a successful credit won't be doubled on replay.
    await recordEvent();
    console.error("[webhook] credit_wallet failed:", creditError.message);
    return NextResponse.json({ error: "credit_failed" }, { status: 500 });
  }

  // 7. Mark order paid + claim the event idempotently.
  await admin
    .from("topup_orders")
    .update({ status: "paid", updated_at: new Date().toISOString() })
    .eq("id", order.id);
  await recordEvent();

  return NextResponse.json(
    { ok: true, credited: creditsAmount, orderId: order.id },
    { status: 200 },
  );
}

export async function GET() {
  return NextResponse.json({ ok: true, message: "NOWPayments webhook endpoint." });
}
