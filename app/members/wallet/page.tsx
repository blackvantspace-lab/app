import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";
import WalletClient from "@/components/members/WalletClient";
import type { WalletBalance, TopupOrder, PlatformSettings, WithdrawalRecord } from "@/components/members/wallet.types";

export const metadata: Metadata = { title: "Wallet & Transfers" };

export default async function WalletPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const [{ data: wallets }, { data: orders }, { data: platformSettings }, { data: withdrawals }] =
    await Promise.all([
      supabase
        .from("wallets")
        .select("wallet_type, balance_credits, currency, updated_at")
        .eq("user_id", user.id),
      supabase
        .from("topup_orders")
        .select("id, usd_amount, amount_money, credits_amount, currency, credits, status, provider, method, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase.from("platform_settings").select("min_topup_usd").eq("id", 1).maybeSingle(),
      supabase
        .from("bonus_withdrawals")
        .select("id, amount_credits, status, payout_method, payout_address, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const minTopupUsd = Number(platformSettings?.min_topup_usd ?? 1);

  return (
    <WalletClient
      wallets={wallets as WalletBalance[]}
      orders={orders as TopupOrder[]}
      minTopupUsd={minTopupUsd}
      withdrawals={withdrawals as WithdrawalRecord[]}
    />
  );
}
