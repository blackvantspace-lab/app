import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildContextBundle, llmReply } from "@/lib/ai";
import { AI_LABEL, isAiConfigured } from "@/lib/ai/provider";
import { AiRouterError } from "@/lib/ai/router";

export const dynamic = "force-dynamic";

const FEATURE_KEY = "ai_analyst_message";
const FALLBACK_COST = 5; // feature_pricing.ai_analyst_message (1 USD = 100 BVcredit)

type RpcError = { message?: string } | null;
type RpcResult<T> = { data: T | null; error: RpcError };

/** bigint/numeric columns arrive as JSON strings; normalise safely. */
function toInt(value: unknown, fallback = 0): number {
  const n = typeof value === "string" ? Number.parseInt(value, 10) : typeof value === "number" ? value : NaN;
  return Number.isFinite(n) ? n : fallback;
}

/** PostgREST "function not found" — e.g. DB not yet migrated to record_ai_usage v2. */
function isFunctionMissing(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "PGRST202" || /function .*(match )?not found/i.test(error.message ?? "");
}

interface AiUsageParams {
  userId: string;
  requestId: string;
  ledgerId: number;
  credits: number;
  dataMode: string;
  /** Model that answered (success) or null when every tier failed. */
  model: string | null;
  /** 'groq' — server-side only, never sent to the client. */
  provider: string | null;
  failoverFrom: string | null;
  latencyMs: number | null;
  status: "ok" | "failed" | "refunded";
  errorDetail?: string | null;
}

type UsageRpcResult = { error: { code?: string; message?: string } | null };

/**
 * Log one AI request to ai_usage (service role, best effort). Uses the
 * router-aware record_ai_usage signature (migration 20261224120000); when
 * the database has not been migrated yet, falls back to the classic
 * nine-argument call so usage is still recorded.
 */
async function recordAiUsage(admin: NonNullable<ReturnType<typeof createAdminClient>>, p: AiUsageParams): Promise<UsageRpcResult> {
  const base = {
    p_user_id: p.userId,
    p_feature: FEATURE_KEY,
    p_model: p.model,
    p_data_mode: p.dataMode,
    p_request_id: p.requestId,
    p_ledger_id: p.ledgerId,
    p_amount: p.credits,
    p_ref_type: "ai_analyst_message",
    p_ref_id: p.requestId,
  };
  const full = (await admin.rpc("record_ai_usage", {
    ...base,
    p_provider: p.provider,
    p_failover_from: p.failoverFrom,
    p_latency_ms: p.latencyMs,
    p_status: p.status,
    p_error_detail: p.errorDetail ?? null,
  })) as UsageRpcResult;
  if (!full.error || !isFunctionMissing(full.error)) return full;
  return (await admin.rpc("record_ai_usage", base)) as UsageRpcResult;
}

/** GET /api/ai — lightweight status for the chat header (no auth required). */
export async function GET() {
  return NextResponse.json({ ok: true, configured: isAiConfigured(), label: AI_LABEL });
}

/**
 * POST /api/ai  { "message": "Analyse BTCUSD", "requestId": "<uuid, optional>" }
 *
 * Pay-as-you-go flow (members) — Groq (openai/gpt-oss-120b) only:
 *   1. Check BVsmart Analysis Wallet >= 5 BVcredit; if less → 402 + CTA
 *      "Transfer from Main Wallet".
 *   2. Debit 5 BVcredit BEFORE the AI call (`debit_feature`, idempotent per
 *      request via `ai:<requestId>`).
 *   3. AI failure (any HTTP error, timeout, empty reply) → idempotent refund
 *      via `credit_wallet` with key `refund:<requestId>`.
 *   4. Log ai_usage: provider='groq', model, latency_ms, request_id,
 *      ledger_id, status.
 *   5. Unconfigured deployments and anonymous visitors fall back to the
 *      rules engine with a clear status — no AI call, no charge.
 */
export async function POST(request: Request) {
  let body: { message?: unknown; request_id?: unknown; requestId?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }
  if (message.length > 1000) {
    return NextResponse.json({ error: "message is too long (max 1000 characters)" }, { status: 400 });
  }

  const rawRequestId = body.requestId ?? body.request_id;
  const requestId =
    typeof rawRequestId === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(rawRequestId) ? rawRequestId : randomUUID();

  const configured = isAiConfigured();

  let bundle;
  try {
    bundle = await buildContextBundle(message);
  } catch {
    return NextResponse.json(
      { error: "Could not build market context right now. Please try again in a moment." },
      { status: 502 },
    );
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = typeof claims?.claims?.sub === "string" ? claims.claims.sub : null;

  // No key/model in this environment → rules engine with a clear status.
  if (!configured) {
    return NextResponse.json({
      reply: bundle.rulesReply,
      engine: "rules",
      configured: false,
      label: AI_LABEL,
      notice: "AI not configured — Rules Engine Preview",
    });
  }

  // Key configured but no session → anonymous visitors stay on the rules
  // engine; conversational answers are members-only pay-as-you-go.
  if (!userId) {
    return NextResponse.json({
      reply: bundle.rulesReply,
      engine: "rules",
      configured: true,
      label: AI_LABEL,
      notice: "Sign in to unlock BVsmart AI answers — 5 BVcredit per message (members only).",
    });
  }

  // 1) Price + balance check before spending anything.
  const { data: pricing } = await supabase
    .from("feature_pricing")
    .select("credits_cost")
    .eq("feature_key", FEATURE_KEY)
    .eq("active", true)
    .maybeSingle();
  const costRaw = toInt(pricing?.credits_cost, 0);
  const cost = costRaw > 0 ? costRaw : FALLBACK_COST;

  const { data: wallet } = await supabase
    .from("wallets")
    .select("balance_credits")
    .eq("user_id", userId)
    .eq("wallet_type", "analysis")
    .maybeSingle();
  const balance = toInt(wallet?.balance_credits, 0);

  const insufficient = (balanceAfter?: number) =>
    NextResponse.json(
      {
        error: "insufficient_credits",
        code: "INSUFFICIENT_CREDITS",
        message: `This BVsmart AI message costs ${cost} BVcredit, but your BVsmart Analysis wallet only holds ${balanceAfter ?? balance} BVcredit.`,
        cost,
        balance: balanceAfter ?? balance,
        cta: { label: "Transfer from Main Wallet", href: "/members/wallet" },
      },
      { status: 402 },
    );

  if (balance < cost) return insufficient();

  // 2) Debit BEFORE the AI call (idempotent per request).
  //    debit_feature is service_role-only (wallet mutation must not be
  //    executable by the anon/authenticated client), so use the admin client.
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Payment system is not configured on the server. No credits were taken — please try again later." },
      { status: 500 },
    );
  }
  const debit = (await admin.rpc("debit_feature", {
    p_user_id: userId,
    p_feature_key: FEATURE_KEY,
    p_idempotency_key: `ai:${requestId}`,
    p_ref_type: "ai_analyst_message",
    p_ref_id: requestId,
  })) as RpcResult<{ ledger_id: unknown; amount_credits: unknown; idempotent_replay: boolean }>;

  if (debit.error) {
    const detail = debit.error.message ?? "";
    if (detail.includes("insufficient_credits")) return insufficient(); // concurrent spend won the race
    if (detail.includes("feature_not_found_or_inactive")) {
      return NextResponse.json({
        reply: bundle.rulesReply,
        engine: "rules",
        configured: true,
        label: AI_LABEL,
        notice: "AI not configured — Rules Engine Preview",
      });
    }
    console.error(`[ai] debit_feature failed (requestId=${requestId}):`, detail);
    return NextResponse.json(
      { error: "Could not process the BVcredit charge. No credits were taken — please try again." },
      { status: 500 },
    );
  }

  const charged = toInt(debit.data?.amount_credits, cost);
  const ledgerId = debit.data?.ledger_id;

  // Post-debit Analysis Wallet balance, returned to the client so the
  // topbar/state updates immediately after the charge (no page reload needed).
  const { data: walletAfterDebit } = await supabase
    .from("wallets")
    .select("balance_credits")
    .eq("user_id", userId)
    .eq("wallet_type", "analysis")
    .maybeSingle();
  const postDebitBalance = toInt(walletAfterDebit?.balance_credits, NaN);

  // 3) The AI call itself — routed to Groq (lib/ai/router.ts).
  try {
    const result = await llmReply(message, bundle.context);

    // Record usage (service role, best-effort — the answer already shipped).
    if (ledgerId != null) {
      const { error: usageError } = await recordAiUsage(admin, {
        userId,
        requestId,
        ledgerId: toInt(ledgerId, 0),
        credits: charged,
        dataMode: bundle.dataMode,
        model: result.model,
        provider: result.provider,
        failoverFrom: result.failoverFrom,
        latencyMs: result.latencyMs,
        status: "ok",
      });
      if (usageError) console.error(`[ai] record_ai_usage failed (requestId=${requestId}):`, usageError.message);
    }

    return NextResponse.json({
      reply: result.text,
      engine: "llm",
      configured: true,
      label: AI_LABEL,
      cost: charged,
      balance: Number.isFinite(postDebitBalance) ? postDebitBalance : balance - charged,
      replay: debit.data?.idempotent_replay === true,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown error";
    console.error(`[ai] LLM call failed after router failover (requestId=${requestId}):`, detail);

    // 4) Refund — idempotent, so retried requests cannot refund twice.
    //    `admin` is guaranteed non-null above (service_role required to debit).
    let refunded = false;
    for (let attempt = 1; attempt <= 2 && !refunded; attempt++) {
      const r = (await admin.rpc("credit_wallet", {
          p_user_id: userId,
          p_wallet_type: "analysis",
          p_amount: charged,
          p_entry_type: "refund",
          p_idempotency_key: `refund:${requestId}`,
          p_ref_type: "ai_refund",
          p_ref_id: requestId,
        })) as RpcResult<unknown>;
        refunded = !r.error;
        if (r.error) console.error(`[ai] refund attempt ${attempt} failed (requestId=${requestId}):`, r.error.message);
      }

      // 5) Record the failed attempt (best-effort) so router/provider health
      //    is visible in ai_usage: status 'refunded' when the credit went
      //    back, 'failed' when the refund could not be confirmed.
      if (ledgerId != null) {
        const lastProvider =
          error instanceof AiRouterError && error.attempts.length > 0
            ? error.attempts[error.attempts.length - 1].provider
            : null;
        const { error: usageError } = await recordAiUsage(admin, {
          userId,
          requestId,
          ledgerId: toInt(ledgerId, 0),
          credits: charged,
          dataMode: bundle.dataMode,
          model: null,
          provider: lastProvider,
          failoverFrom: null,
          latencyMs: null,
          status: refunded ? "refunded" : "failed",
          errorDetail: detail.slice(0, 500),
        });
        if (usageError) console.error(`[ai] record_ai_usage (failure) failed (requestId=${requestId}):`, usageError.message);
      }

    // Post-refund Analysis Wallet balance for the client topbar.
    let postRefundBalance = balance - charged;
    const balanceClient = admin ?? supabase;
    const { data: walletAfterRefund } = await balanceClient
      .from("wallets")
      .select("balance_credits")
      .eq("user_id", userId)
      .eq("wallet_type", "analysis")
      .maybeSingle();
    const actual = toInt(walletAfterRefund?.balance_credits, NaN);
    if (Number.isFinite(actual)) postRefundBalance = actual;

    return NextResponse.json(
      refunded
        ? {
            error: `BVsmart AI is temporarily unavailable. Your ${charged} BVcredit has been refunded.`,
            code: "AI_UNAVAILABLE_REFUNDED",
            cost: charged,
            balance: postRefundBalance,
          }
        : {
            error: "BVsmart AI is temporarily unavailable. Please try again in a moment.",
            code: "AI_UNAVAILABLE",
            cost: charged,
            balance: postRefundBalance,
          },
      { status: 502 },
    );
  }
}