import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/topup/create  { "amountUsd": number, "method": "crypto" | "manual", "provider"?: string }
 *
 * Creates a pending top-up order (1 USD = 100 BVcredit).
 *
 * Rules enforced here and in the create_topup_order RPC:
 * - Minimum top-up: $1.00 USD = 100 BVcredit (platform_settings.min_topup_usd).
 * - Amounts are validated server-side; client values are never trusted for credits.
 * - Crypto orders create a NOWPayments invoice. The platform receives exactly
 *   `price_amount` net; NOWPayments fees are added on top and paid by the sender
 *   (`is_fee_paid_by_user`).
 * - Manual orders stay pending until an admin verifies them. No charge is made yet.
 */

const FALLBACK_MIN_USD = 1.0;
const FALLBACK_MIN_CREDITS = 100;

const NOWPAYMENTS_API_URL = "https://api.nowpayments.io/v1/invoice";

function siteUrl() {
  return "https://blackvant.space";
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = data.claims.sub as string;

  let body: { amountUsd?: unknown; method?: unknown; provider?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const method = typeof body.method === "string" ? body.method.toLowerCase() : "";
  if (method !== "crypto" && method !== "manual") {
    return NextResponse.json(
      { error: "invalid_method", message: "Choose a payment method: crypto or manual." },
      { status: 400 },
    );
  }

  const amountRaw = typeof body.amountUsd === "string" ? Number(body.amountUsd) : body.amountUsd;
  const amountUsd = typeof amountRaw === "number" ? amountRaw : NaN;
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    return NextResponse.json(
      { error: "invalid_amount", message: "Enter a valid top-up amount in USD." },
      { status: 400 },
    );
  }

  // Minimum top-up: $1.00 USD = 100 BVcredit (from platform_settings).
  const { data: settings } = await supabase
    .from("platform_settings")
    .select("min_topup_usd, min_topup_credits")
    .eq("id", 1)
    .maybeSingle();
  const minUsd = Number(settings?.min_topup_usd ?? FALLBACK_MIN_USD);
  const minCredits = Number(settings?.min_topup_credits ?? FALLBACK_MIN_CREDITS);
  const effectiveMinUsd = Number.isFinite(minUsd) && minUsd > 0 ? minUsd : FALLBACK_MIN_USD;
  const effectiveMinCredits =
    Number.isFinite(minCredits) && minCredits > 0 ? minCredits : FALLBACK_MIN_CREDITS;

  if (amountUsd < effectiveMinUsd) {
    return NextResponse.json(
      {
        error: "below_minimum_topup",
        code: "BELOW_MINIMUM_TOPUP",
        message: `The minimum top-up is $${effectiveMinUsd.toFixed(2)} USD (${effectiveMinCredits.toLocaleString()} BVcredit).`,
        minUsd: effectiveMinUsd,
        minCredits: effectiveMinCredits,
      },
      { status: 400 },
    );
  }

  // Round to cents server-side; credits are derived from USD only.
  const normalizedUsd = Math.round(amountUsd * 100) / 100;

  const { data: order, error: orderError } = await supabase.rpc("create_topup_order", {
    p_user_id: userId,
    p_method: method,
    p_usd_amount: normalizedUsd,
    p_provider: null,
  });

  if (orderError) {
    const detail = orderError.message ?? "";
    if (detail.includes("minimum_topup_not_met")) {
      return NextResponse.json(
        {
          error: "below_minimum_topup",
          code: "BELOW_MINIMUM_TOPUP",
          message: `The minimum top-up is $${effectiveMinUsd.toFixed(2)} USD (${effectiveMinCredits.toLocaleString()} BVcredit).`,
          minUsd: effectiveMinUsd,
          minCredits: effectiveMinCredits,
        },
        { status: 400 },
      );
    }
    console.error("[topup] create_topup_order failed:", detail);
    return NextResponse.json(
      { error: "topup_failed", message: "Could not create the top-up order. Please try again." },
      { status: 500 },
    );
  }

  const row = Array.isArray(order) ? order[0] : order;
  const orderId = Number(row?.id ?? null);
  const credits = Number(row?.credits ?? Math.round(normalizedUsd * 100));
  if (!orderId) {
    return NextResponse.json(
      { error: "topup_failed", message: "Could not create the top-up order. Please try again." },
      { status: 500 },
    );
  }

  let invoiceUrl: string | null = null;

  // Crypto: create a NOWPayments invoice so the client can pay directly.
  // price_amount = net USD the platform wants to receive (min $1).
  // is_fee_paid_by_user = true → fee added on top of the client's payment.
  if (method === "crypto") {
    const apiKey = process.env.NOWPAYMENTS_API_KEY;
    if (!apiKey) {
      console.error("[topup] NOWPAYMENTS_API_KEY not configured");
    } else {
      try {
        const payload = {
          price_amount: normalizedUsd,
          price_currency: "usd",
          is_fee_paid_by_user: true,
          order_id: String(orderId),
          ipn_callback_url: `${siteUrl()}/api/payment/webhook`,
          success_url: `${siteUrl()}/members/wallet?topup=success`,
          cancel_url: `${siteUrl()}/members/wallet?topup=cancel`,
        };
        const res = await fetch(NOWPAYMENTS_API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
          },
          body: JSON.stringify(payload),
        });
        const result = (await res.json()) as {
          id?: number | string;
          invoice_url?: string;
          error?: string;
        };
        if (!res.ok || !result?.id) {
          console.error("[topup] nowpayments invoice failed:", res.status, result.error ?? result);
        } else {
          invoiceUrl = String(result.invoice_url ?? "");
          // Record provider + provider_ref on the order (service role: no client write policy).
          const admin = createAdminClient();
          if (admin) {
            await admin
              .from("topup_orders")
              .update({ provider: "nowpayments", provider_ref: String(result.id) })
              .eq("id", orderId)
              .eq("user_id", userId)
              .eq("status", "pending");
          }
        }
      } catch (err) {
        console.error("[topup] nowpayments invoice error:", err);
      }
    }
  }

  return NextResponse.json({
    ok: true,
    orderId,
    amountUsd: normalizedUsd,
    credits,
    status: "pending",
    invoiceUrl,
    message:
      `Top-up order created: $${normalizedUsd.toFixed(2)} USD → ${credits.toLocaleString()} BVcredit. ` +
      (method === "crypto"
        ? invoiceUrl
          ? "Bayar melalui invoice NOWPayments (caj transaksi ditanggung pengirim)."
          : "Invoice NOWPayments tidak dapat diciptakan; order masih pending."
        : "Payment verified manually by an admin — no charge has been made yet."),
  });
}
