import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/topup/create  { "amountUsd": number, "method": "crypto" | "manual", "provider"?: string }
 *
 * Creates a pending top-up order (1 USD = 100 BVcredit).
 *
 * Rules enforced here and in the create_topup_order RPC:
 * - Minimum top-up: $10.00 USD = 1,000 BVcredit (platform_settings.min_topup_usd).
 * - Amounts are validated server-side; client values are never trusted for credits.
 * - No charge is made: orders stay pending until an admin verifies them.
 */

const FALLBACK_MIN_USD = 10.0;
const FALLBACK_MIN_CREDITS = 1000;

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

  // Approved unit economics: minimum top-up $10.00 USD = 1,000 BVcredit.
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
  const provider =
    typeof body.provider === "string" && body.provider.trim() ? body.provider.trim().slice(0, 64) : null;

  const { data: order, error: orderError } = await supabase.rpc("create_topup_order", {
    p_user_id: userId,
    p_method: method,
    p_usd_amount: normalizedUsd,
    p_provider: provider,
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
  const credits = Number(row?.credits ?? Math.round(normalizedUsd * 100));

  return NextResponse.json({
    ok: true,
    orderId: row?.id ?? null,
    amountUsd: normalizedUsd,
    credits,
    status: row?.status ?? "pending",
    message:
      `Top-up order created: $${normalizedUsd.toFixed(2)} USD → ${credits.toLocaleString()} BVcredit. ` +
      "Payments are verified manually by an admin — no charge has been made yet.",
  });
}