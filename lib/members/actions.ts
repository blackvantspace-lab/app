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
