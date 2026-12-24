"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { error?: string; message?: string };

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

  const { error } = await ctx.supabase.rpc("start_plugin_session", {
    p_user_id: ctx.userId,
    p_connection_id: null,
    p_strategy: "bvsmart_default",
    p_risk_pct: riskRaw,
  });
  if (error) {
    const detail = error.message ?? "";
    if (detail.includes("plugin_session_requires_min_balance")) {
      return {
        error:
          "A Plug-in Wallet balance of at least 500 BVcredit ($5.00) is required to start a session. Transfer BVcredit from your Main Wallet or top up.",
      };
    }
    return { error: `Failed to start session: ${detail}` };
  }

  revalidatePath("/members/plugin");
  return { message: "Plug-in session started." };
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
  if (!symbol) return { error: "Symbol is required." };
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

export async function saveAnalysis(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const symbol = String(formData.get("symbol") ?? "").trim().toUpperCase();
  const timeframe = String(formData.get("timeframe") ?? "1D").trim() || "1D";
  const signal = String(formData.get("signal") ?? "").trim() || null;
  const scoreRaw = String(formData.get("score") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim();
  const score = scoreRaw ? Number(scoreRaw) : null;
  if (!symbol) return { error: "Symbol is required." };

  const ctx = await requireUserId();
  if ("error" in ctx) return { error: ctx.error };

  const { error } = await ctx.supabase.from("saved_analysis").insert({
    user_id: ctx.userId,
    symbol,
    timeframe,
    signal,
    score: Number.isFinite(score as number) ? score : null,
    title,
    payload: notes ? { notes } : {},
  });
  if (error) return { error: error.message };
  revalidatePath("/members/saved");
  revalidatePath("/members");
  return { message: `Analysis for ${symbol} saved.` };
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
