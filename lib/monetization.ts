import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * PAYG unit economics for the member area. 1 USD = 100 BVcredit.
 *
 * Costs mirror the `feature_pricing` catalog (DB is the source of truth; the
 * fallbacks below only apply if the catalog row is missing). Every charge is
 * debited from the 'analysis' (BVsmart Analysis) wallet through the
 * `debit_feature` RPC, which writes an immutable wallet_ledger entry.
 */
export const FALLBACK_COSTS = {
  /** AI Analyst message (per request). */
  ai_analyst_message: 5,
  /** Full Market Screener view — balance gate (no per-view charge). */
  screener_full: 5,
  /** Screener CSV export — charged per export. */
  screener_export: 10,
  /** Saved analysis snapshot — charged per save. */
  save_analysis: 2,
  /** Terminal AI Analysis unlock — charged per symbol, 24h entitlement. */
  terminal_unlock: 5,
} as const;

export type FeatureKey = keyof typeof FALLBACK_COSTS;

/** Terminal unlock entitlement lifetime (hours). */
export const UNLOCK_TTL_HOURS = 24;

/** Standard CTA shown with PAYG gating errors (transfer BVcredit to Analysis). */
export const TRANSFER_CTA = { label: "Transfer from Main Wallet", href: "/members/wallet" } as const;

/** Read a feature cost from feature_pricing, falling back to the constant. */
export async function getFeatureCost(
  supabase: SupabaseClient,
  featureKey: FeatureKey,
): Promise<number> {
  const { data } = await supabase
    .from("feature_pricing")
    .select("credits_cost")
    .eq("feature_key", featureKey)
    .eq("active", true)
    .maybeSingle();
  const cost = Number(data?.credits_cost ?? 0);
  return Number.isFinite(cost) && cost > 0 ? cost : FALLBACK_COSTS[featureKey];
}

/** BVsmart Analysis Wallet balance for a member (0 when missing). */
export async function getAnalysisBalance(
  supabase: SupabaseClient,
  userId: string,
): Promise<number> {
  const { data } = await supabase
    .from("wallets")
    .select("balance_credits")
    .eq("user_id", userId)
    .eq("wallet_type", "analysis")
    .maybeSingle();
  const balance = Number(data?.balance_credits ?? 0);
  return Number.isFinite(balance) ? balance : 0;
}

/** True when the user holds an active terminal_unlock entitlement for a symbol. */
export async function hasTerminalUnlock(
  supabase: SupabaseClient,
  userId: string,
  symbol: string,
): Promise<boolean> {
  const { count } = await supabase
    .from("feature_unlocks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("feature_key", "terminal_unlock")
    .eq("scope_key", symbol.toUpperCase())
    .gt("expires_at", new Date().toISOString());
  return (count ?? 0) > 0;
}

/** True when the user holds any active terminal_unlock entitlement. */
export async function hasAnyTerminalUnlock(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { count } = await supabase
    .from("feature_unlocks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("feature_key", "terminal_unlock")
    .gt("expires_at", new Date().toISOString());
  return (count ?? 0) > 0;
}

/** Set of symbol scope_keys the user has an active terminal_unlock for. */
export async function getUnlockedSymbols(
  supabase: SupabaseClient,
  userId: string,
): Promise<Set<string>> {
  const { data } = await supabase
    .from("feature_unlocks")
    .select("scope_key")
    .eq("user_id", userId)
    .eq("feature_key", "terminal_unlock")
    .gt("expires_at", new Date().toISOString());
  return new Set((data ?? []).map((row) => row.scope_key));
}