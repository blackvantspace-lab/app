import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/wallet/payout-wallet
 * Returns the authenticated member's saved payout wallet (if any).
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }

  const { data: wallet, error: dbError } = await admin
    .from("user_payout_wallets")
    .select("payout_network, payout_address, wallet_label, updated_at")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (dbError) {
    return NextResponse.json({ error: "fetch_failed" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    payout_network: wallet?.payout_network ?? null,
    payout_address: wallet?.payout_address ?? null,
    wallet_label: wallet?.wallet_label ?? null,
    updated_at: wallet?.updated_at ?? null,
  });
}

/**
 * POST /api/wallet/payout-wallet
 * Saves (upserts) the authenticated member's default payout wallet.
 * Body: { payout_network, payout_address, wallet_label? }
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }

  let body: { payout_network?: unknown; payout_address?: unknown; wallet_label?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const payoutNetwork = typeof body.payout_network === "string" ? body.payout_network.trim() : "";
  const payoutAddress = typeof body.payout_address === "string" ? body.payout_address.trim() : "";
  const walletLabel =
    typeof body.wallet_label === "string" ? body.wallet_label.trim() || null : null;

  const VALID_NETWORKS = [
    "USDT (TRC20)",
    "USDT (BEP20)",
    "USDT (ERC20)",
    "BTC",
    "ETH",
    "SOL",
  ];

  if (!VALID_NETWORKS.includes(payoutNetwork)) {
    return NextResponse.json(
      { error: "invalid_network", message: "Select a valid payout network." },
      { status: 400 },
    );
  }
  if (payoutAddress.length < 1 || payoutAddress.length > 255) {
    return NextResponse.json(
      { error: "invalid_address", message: "Enter a valid payout wallet address." },
      { status: 400 },
    );
  }

  const { error: upsertError } = await admin
    .from("user_payout_wallets")
    .upsert(
      {
        user_id: data.user.id,
        payout_network: payoutNetwork,
        payout_address: payoutAddress,
        wallet_label: walletLabel,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

  if (upsertError) {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    payout_network: payoutNetwork,
    payout_address: payoutAddress,
    wallet_label: walletLabel,
    message: "Payout wallet saved.",
  });
}
