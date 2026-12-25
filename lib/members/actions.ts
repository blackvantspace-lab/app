"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getInstrument } from "@/lib/instruments";
import { getAllAnalyses } from "@/lib/providers";
import { getFeatureCost, TRANSFER_CTA } from "@/lib/monetization";

export type ActionState = {
  error?: string;
  message?: string;
  /** Optional CTA shown with the error (e.g. transfer BVcredit). */
  cta?: { label: string; href: string };
};

async function requireUserId(): Promise<{ supabase: Awaited<ReturnType<typeof createClient>>; userId: string } | { error: string }> {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { error: "You must be signed in." };
  return { supabase, userId: user.id };
}

/**
 * BVsmart Trading (Managed Pilot) withdrawal request.
 *
 * BVcredit in the Main / Analysis / Plug-in wallets is non-withdrawable.
 * Only the BVsmart Trading Wallet allows withdrawal requests (principal /
 * profit), processed manually by an admin via managed_withdrawals.
 */
export async function requestManagedWithdrawalAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ctx = await requireUserId();
  if ("error" in ctx) return { error: ctx.error };

  const amountRaw = Number(formData.get("amount"));
  const ref = String(formData.get("ref") ?? "").trim() || null;
  if (!Number.isInteger(amountRaw) || amountRaw < 1) {
    return { error: "Amount must be a positive integer (BVcredit)." };
  }

  const { error } = await ctx.supabase.rpc("request_managed_withdrawal", {
    p_user_id: ctx.userId,
    p_amount: amountRaw,
    p_ref: ref,
  });
  if (error) {
    const detail = error.message ?? "";
    if (detail.includes("insufficient_credits")) {
      return { error: "BVsmart Trading Wallet balance is insufficient for this withdrawal." };
    }
    if (detail.includes("invalid_amount")) {
      return { error: "Amount must be a positive integer (BVcredit)." };
    }
    return { error: `Failed to submit withdrawal request: ${detail}` };
  }

  revalidatePath("/members/trading");
  return {
    message:
      "Withdrawal request submitted. It will be reviewed and processed manually by the admin team (Managed Pilot).",
  };
}

/**
 * Start a BVsmart Plug-in session.
 * Requires at least 500 BVcredit ($5.00) in the BVsmart Plug-in Wallet.
 * Debits the session activation fee (50 BVcredit / week) idempotently.
 */
export async function startPluginSessionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ctx = await requireUserId();
  if ("error" in ctx) return { error: ctx.error };

  const riskRaw = Number(formData.get("riskPct") ?? 1);
  if (!Number.isFinite(riskRaw) || riskRaw <= 0 || riskRaw > 100) {
    return { error: "Risk % must be between 0 and 100." };
  }

  const idempotencyKey = String(formData.get("idempotencyKey") ?? "").trim();
  if (!idempotencyKey || idempotencyKey.length < 8) {
    return { error: "Missing session request id. Please try again." };
  }

  const { error } = await ctx.supabase.rpc("start_plugin_session", {
    p_user_id: ctx.userId,
    p_connection_id: null,
    p_strategy: "bvsmart_default",
    p_risk_pct: riskRaw,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    const detail = error.message ?? "";
    if (detail.includes("plugin_session_requires_min_balance")) {
      return {
        error:
          "A Plug-in Wallet balance of at least 500 BVcredit ($5.00) is required to start a session. Transfer BVcredit from your Main Wallet or top up.",
        cta: TRANSFER_CTA,
      };
    }
    if (detail.includes("plugin_activation_fee_insufficient")) {
      return {
        error:
          "Your Plug-in Wallet balance is too low to cover the session activation fee. Transfer BVcredit from your Main Wallet or top up.",
        cta: TRANSFER_CTA,
      };
    }
    return { error: `Failed to start session: ${detail}` };
  }

  revalidatePath("/members/plugin");
  return { message: "Plug-in session started. Activation fee debited from your Plug-in Wallet." };
}

/** Pause one or all active BVsmart Plug-in sessions. */
export async function pausePluginSessionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ctx = await requireUserId();
  if ("error" in ctx) return { error: ctx.error };

  const sessionIdRaw = String(formData.get("sessionId") ?? "").trim();
  const sessionId = sessionIdRaw && Number.isInteger(Number(sessionIdRaw)) ? Number(sessionIdRaw) : null;

  const { error } = await ctx.supabase.rpc("pause_plugin_session", {
    p_user_id: ctx.userId,
    p_session_id: sessionId,
  });
  if (error) return { error: `Failed to pause session: ${error.message}` };

  revalidatePath("/members/plugin");
  return { message: sessionId ? "Session paused." : "All active sessions paused." };
}

export async function addToWatchlist(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const symbol = String(formData.get("symbol") ?? "").trim().toUpperCase();
  const market = String(formData.get("market") ?? "").trim().toLowerCase() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;
  if (!symbol) return { error: "Symbol is required. Pick an instrument from the catalog list." };
  if (!getInstrument(symbol)) {
    return { error: `Unknown symbol "${symbol}". Pick an instrument from the catalog list.` };
  }
  if (symbol.length > 32) return { error: "Symbol is too long." };

  const ctx = await requireUserId();
  if ("error" in ctx) return { error: ctx.error };

  const { error } = await ctx.supabase.from("watchlist").insert({
    user_id: ctx.userId,
    symbol,
    market,
    notes,
  });
  if (error) {
    if (error.code === "23505") return { error: `${symbol} is already in your watchlist.` };
    return { error: error.message };
  }
  revalidatePath("/members/watchlist");
  revalidatePath("/members");
  return { message: `${symbol} added to watchlist.` };
}

export async function removeFromWatchlist(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const ctx = await requireUserId();
  if ("error" in ctx) return;
  await ctx.supabase.from("watchlist").delete().eq("id", id).eq("user_id", ctx.userId);
  revalidatePath("/members/watchlist");
  revalidatePath("/members");
}

/**
 * Save an analysis snapshot — PAYG: debits feature_pricing.save_analysis
 * (2 BVcredit) from the BVsmart Analysis Wallet BEFORE the insert.
 * Idempotent per client nonce (retry-safe: a replayed nonce never double-charges).
 */
export async function saveAnalysis(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const symbol = String(formData.get("symbol") ?? "").trim().toUpperCase();
  const timeframe = String(formData.get("timeframe") ?? "1D").trim() || "1D";
  const signal = String(formData.get("signal") ?? "").trim() || null;
  const scoreRaw = String(formData.get("score") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim();
  const nonce = String(formData.get("saveId") ?? "").trim();
  const score = scoreRaw ? Number(scoreRaw) : null;

  if (!symbol) return { error: "Symbol is required." };
  if (!getInstrument(symbol)) {
    return { error: `Unknown symbol "${symbol}". Pick an instrument from the catalog list.` };
  }
  if (!nonce || nonce.length < 8) return { error: "Missing save request id. Please try again." };

  const ctx = await requireUserId();
  if ("error" in ctx) return { error: ctx.error };

  const cost = await getFeatureCost(ctx.supabase, "save_analysis");

  // Balance gate: block (with a transfer CTA) when the Analysis wallet is short.
  const { data: wallet } = await ctx.supabase
    .from("wallets")
    .select("balance_credits")
    .eq("user_id", ctx.userId)
    .eq("wallet_type", "analysis")
    .maybeSingle();
  const balance = Number(wallet?.balance_credits ?? 0);
  if (balance < cost) {
    return {
      error: `Save Analysis costs ${cost} BVcredit from your BVsmart Analysis Wallet, but your balance is ${balance} BVcredit.`,
      cta: TRANSFER_CTA,
    };
  }

  // Debit BEFORE the insert (idempotent per saveId).
  const { error: debitErr } = await ctx.supabase.rpc("debit_feature", {
    p_user_id: ctx.userId,
    p_feature_key: "save_analysis",
    p_idempotency_key: `save_analysis:${nonce}`,
    p_ref_type: "save_analysis",
    p_ref_id: symbol,
  });
  if (debitErr) {
    const detail = debitErr.message ?? "";
    if (detail.includes("insufficient_credits")) {
      return {
        error: `Your BVsmart Analysis Wallet balance is below the ${cost} BVcredit save cost.`,
        cta: TRANSFER_CTA,
      };
    }
    return { error: `Could not process the BVcredit charge: ${detail}` };
  }

  const { error } = await ctx.supabase.from("saved_analysis").insert({
    user_id: ctx.userId,
    symbol,
    timeframe,
    signal,
    score: Number.isFinite(score as number) ? score : null,
    title,
    payload: notes ? { notes } : {},
  });
  if (error) {
    // The charge already landed; surface it clearly instead of silently losing it.
    return {
      error: `BVcredit was debited but the snapshot failed to save (${error.message}). Please contact support with this reference.`,
    };
  }

  revalidatePath("/members/saved");
  revalidatePath("/members");
  return {
    message: `Analysis for ${symbol} saved. ${cost} BVcredit debited — Analysis Wallet balance: ${balance - cost} BVcredit.`,
  };
}

/** One CSV row returned by exportScreenerCsvAction after a successful charge. */
export interface ScreenerCsvRow {
  symbol: string;
  name: string;
  market: string;
  price: number;
  changePct: number;
  signal: string;
  score: number;
  confidence: number;
  rsi: number;
  support: number;
  resistance: number;
  planDirection: string;
}

export type ExportState = ActionState & {
  code?: string;
  rows?: ScreenerCsvRow[];
  balanceAfter?: number;
};

/**
 * Export the full screener as CSV — PAYG: debits feature_pricing.screener_export
 * (10 BVcredit) from the Analysis Wallet BEFORE the data is returned.
 * The full dataset is never sent to a client that has not paid.
 */
export async function exportScreenerCsvAction(_prev: ExportState, formData: FormData): Promise<ExportState> {
  const nonce = String(formData.get("exportId") ?? "").trim();
  if (!nonce || nonce.length < 8) return { error: "Missing export request id. Please try again." };

  const ctx = await requireUserId();
  if ("error" in ctx) return { error: ctx.error };

  const cost = await getFeatureCost(ctx.supabase, "screener_export");

  const { data: wallet } = await ctx.supabase
    .from("wallets")
    .select("balance_credits")
    .eq("user_id", ctx.userId)
    .eq("wallet_type", "analysis")
    .maybeSingle();
  const balance = Number(wallet?.balance_credits ?? 0);
  if (balance < cost) {
    return {
      code: "INSUFFICIENT_CREDITS",
      error: `Export CSV costs ${cost} BVcredit, but your BVsmart Analysis Wallet holds ${balance} BVcredit.`,
      cta: TRANSFER_CTA,
    };
  }

  const { error: debitErr } = await ctx.supabase.rpc("debit_feature", {
    p_user_id: ctx.userId,
    p_feature_key: "screener_export",
    p_idempotency_key: `screener_export:${nonce}`,
    p_ref_type: "screener_export",
    p_ref_id: "csv",
  });
  if (debitErr) {
    const detail = debitErr.message ?? "";
    if (detail.includes("insufficient_credits")) {
      return {
        code: "INSUFFICIENT_CREDITS",
        error: `Your BVsmart Analysis Wallet balance is below the ${cost} BVcredit export cost.`,
        cta: TRANSFER_CTA,
      };
    }
    return { error: `Could not process the BVcredit charge: ${detail}` };
  }

  const analyses = await getAllAnalyses("1D", { allowForexStocks: true, allowStockFallback: true });
  const rows: ScreenerCsvRow[] = analyses.map((a) => ({
    symbol: a.symbol,
    name: a.name,
    market: a.market,
    price: a.price,
    changePct: a.changePct,
    signal: a.signal,
    score: a.score,
    confidence: a.confidence,
    rsi: a.indicators.rsi,
    support: a.levels.support,
    resistance: a.levels.resistance,
    planDirection: a.plan.direction,
  }));

  revalidatePath("/members/screener");
  return {
    message: `CSV export ready — ${cost} BVcredit debited. Analysis Wallet balance: ${balance - cost} BVcredit.`,
    rows,
    balanceAfter: balance - cost,
  };
}

export type UnlockState = ActionState & { unlocked?: boolean; alreadyUnlocked?: boolean };

/**
 * Unlock the Terminal AI Analysis for one symbol — PAYG: debits
 * feature_pricing.terminal_unlock (5 BVcredit, 24h entitlement) through the
 * atomic unlock_terminal_analysis RPC. Replaying the same unlockId never
 * double-charges; an active entitlement is returned without a charge.
 */
export async function unlockTerminalAnalysisAction(
  _prev: UnlockState,
  formData: FormData,
): Promise<UnlockState> {
  const symbol = String(formData.get("symbol") ?? "").trim().toUpperCase();
  const unlockId = String(formData.get("unlockId") ?? "").trim();
  if (!symbol || !getInstrument(symbol)) return { error: "Unknown symbol." };
  if (!unlockId || unlockId.length < 8) return { error: "Missing unlock request id. Please try again." };

  const ctx = await requireUserId();
  if ("error" in ctx) return { error: ctx.error };

  const { data, error } = await ctx.supabase.rpc("unlock_terminal_analysis", {
    p_user_id: ctx.userId,
    p_symbol: symbol,
    p_unlock_id: unlockId,
  });
  if (error) {
    const detail = error.message ?? "";
    if (detail.includes("insufficient_credits")) {
      const cost = await getFeatureCost(ctx.supabase, "terminal_unlock");
      return {
        error: `Unlocking AI Analysis costs ${cost} BVcredit, but your BVsmart Analysis Wallet balance is too low.`,
        cta: TRANSFER_CTA,
      };
    }
    return { error: `Could not unlock the analysis: ${detail}` };
  }

  const row = Array.isArray(data) ? data[0] : data;
  revalidatePath("/terminal");
  if (row?.already_unlocked) {
    return { message: `${symbol} is already unlocked for this session — no extra charge.`, unlocked: true, alreadyUnlocked: true };
  }
  return {
    message: `${symbol} AI Analysis unlocked for 24 hours. Balance: ${Number(row?.balance_after ?? 0)} BVcredit.`,
    unlocked: true,
  };
}

export async function deleteSavedAnalysis(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const ctx = await requireUserId();
  if ("error" in ctx) return;
  await ctx.supabase.from("saved_analysis").delete().eq("id", id).eq("user_id", ctx.userId);
  revalidatePath("/members/saved");
  revalidatePath("/members");
}
