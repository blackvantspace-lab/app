/**
 * BlackVant AI model router — server-side routing for the Gemini tier
 * (gemini-2.5-flash, x-goog-api-key) with Groq failover
 * (see lib/ai/provider.ts).
 *
 * Failover rules:
 * - Configured tiers (Gemini primary, Groq secondary) are tried in order.
 *   If a tier fails with 429 / 5xx / timeout / auth error, the request
 *   moves to the next tier and the caller refunds the BVcredit charge.
 * - Failing providers are put into a short server-side cooldown
 *   (module-level cache, per function instance) so a rate-limited or
 *   broken provider is not spammed: 60s for 429 and other 4xx, 30s for
 *   5xx/timeouts/network errors, 5min for auth errors (401/403 — a bad
 *   key will not fix itself in 60s).
 * - A successful call clears that provider's cooldown.
 * - When the tier fails (or none is configured), an `AiRouterError` is
 *   thrown. Callers (app/api/ai/route.ts) use this to refund the BVcredit
 *   charge via the idempotent `refund:<requestId>` credit and record the
 *   attempt in ai_usage with status 'refunded'.
 *
 * Provider names stay server-side only — the UI is white-label "BVsmart AI".
 */

import {
  AiProviderError,
  callTier,
  getAiTiers,
  type AiProviderName,
  type AiTier,
} from "./provider";

/** One failed (or cooldown-skipped) tier attempt, kept for logs and ai_usage. */
export interface AiRouterAttempt {
  provider: AiProviderName;
  /** HTTP status when the provider answered; undefined for timeouts/network/cooldown. */
  status?: number;
  message: string;
}

/** Thrown when every configured tier failed. Carries the per-tier attempt log. */
export class AiRouterError extends AiProviderError {
  readonly attempts: AiRouterAttempt[];
  constructor(message: string, attempts: AiRouterAttempt[]) {
    super(message);
    this.name = "AiRouterError";
    this.attempts = attempts;
  }
}

/** Result of a successful routed chat completion, for ai_usage logging. */
export interface AiRouterResult {
  text: string;
  /** Provider that actually answered ('groq'). */
  provider: AiProviderName;
  model: string;
  /** Tier tried immediately before the successful one, if any. */
  failoverFrom: AiProviderName | null;
  /** End-to-end latency of the successful call, in ms. */
  latencyMs: number;
}

// ---------------------------------------------------------------------------
// Server-side cooldown cache (per function instance — best effort across
// Vercel regions, but enough to stop retry-spamming a failing provider).
// ---------------------------------------------------------------------------

const COOLDOWN_RATE_LIMIT_MS = 60_000; // 429 / per-minute quota
const COOLDOWN_SERVER_ERROR_MS = 30_000; // 5xx, timeout, network
const COOLDOWN_CLIENT_ERROR_MS = 60_000; // other 4xx (bad request, etc.)
const COOLDOWN_AUTH_MS = 300_000; // 401/403 — invalid/expired key

const cooldowns = new Map<AiProviderName, number>(); // provider → cooldown expiry (epoch ms)

function cooldownMsFor(error: unknown): number {
  const status = error instanceof AiProviderError ? error.status : undefined;
  if (status === 429) return COOLDOWN_RATE_LIMIT_MS;
  if (status === 401 || status === 403) return COOLDOWN_AUTH_MS;
  if (status !== undefined && status >= 400 && status < 500) return COOLDOWN_CLIENT_ERROR_MS;
  return COOLDOWN_SERVER_ERROR_MS; // 5xx, timeout (no status), network errors
}

function isCoolingDown(provider: AiProviderName): boolean {
  const until = cooldowns.get(provider);
  return until !== undefined && until > Date.now();
}

function setCooldown(provider: AiProviderName, ms: number): void {
  cooldowns.set(provider, Date.now() + ms);
}

function clearCooldown(provider: AiProviderName): void {
  cooldowns.delete(provider);
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

/**
 * One chat completion with tiered failover.
 *
 * Throws `AiRouterError` when no tier can answer — the caller is responsible
 * for refunding any charge (idempotent `refund:<requestId>`) and recording
 * status='refunded' in ai_usage.
 */
export async function aiChatRouted(system: string, user: string): Promise<AiRouterResult> {
  const tiers: AiTier[] = getAiTiers();
  if (tiers.length === 0) {
    throw new AiRouterError("AI is not configured", []);
  }

  const attempts: AiRouterAttempt[] = [];

  for (let i = 0; i < tiers.length; i++) {
    const tier = tiers[i];

    if (isCoolingDown(tier.name)) {
      attempts.push({ provider: tier.name, message: "skipped (provider in cooldown)" });
      continue;
    }

    const startedAt = Date.now();
    try {
      const text = await callTier(tier, system, user);
      clearCooldown(tier.name);
      return {
        text,
        provider: tier.name,
        model: tier.model,
        failoverFrom: i > 0 ? tiers[i - 1].name : null,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      const latencyMs = Date.now() - startedAt;
      const status = error instanceof AiProviderError ? error.status : undefined;
      const message = error instanceof Error ? error.message : "unknown error";
      setCooldown(tier.name, cooldownMsFor(error));
      attempts.push({ provider: tier.name, status, message });
      // Server log only — never surfaced to the client (white-label).
      console.error(
        `[ai-router] ${tier.name} (${tier.model}) failed after ${latencyMs}ms` +
          `${status !== undefined ? ` [HTTP ${status}]` : ""}: ${message}`,
      );
    }
  }

  const summary = attempts.map((a) => `${a.provider}: ${a.message}`).join(" | ");
  throw new AiRouterError(`All AI providers failed — ${summary}`, attempts);
}