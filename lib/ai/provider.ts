/**
 * BlackVant AI provider layer — white-label "BVsmart AI" in the UI.
 *
 * Locked to Groq (openai/gpt-oss-120b) as the single AI tier:
 *
 *   Tier 1 (only) — Groq: GROQ_BASE_URL, GROQ_MODEL, GROQ_API_KEY.
 *           POST ${GROQ_BASE_URL}/chat/completions with
 *           Authorization: Bearer ${GROQ_API_KEY}.
 *
 * Gemini and DeepSeek are removed — no fallback to either provider.
 * If GROQ_API_KEY is missing, `isAiConfigured()` returns false and the
 * rules engine answers instead (no AI call, no charge).
 *
 * Vendor names never reach the UI (the chat labels itself "BVsmart AI")
 * and the system prompt instructs the model to do the same. Provider
 * names are for server logs and the ai_usage table only.
 */

export const AI_LABEL = "BVsmart AI";

export type AiProviderName = "groq";

export class AiProviderError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "AiProviderError";
    this.status = status;
  }
}

/** One router tier. */
export interface AiTier {
  name: AiProviderName;
  /** Normalized base URL without trailing slash. */
  baseUrl: string;
  model: string;
  apiKey: string;
}

/** A tier plus whether its env requirements are satisfied. */
type ResolvedTier = AiTier & { configured: boolean };

const env = (name: string): string => (process.env[name] ?? "").trim();

/**
 * Tier 1 (only) — Groq (OpenAI-compatible, Bearer auth).
 * Configured when GROQ_API_KEY and GROQ_MODEL resolve.
 */
function groqTier(): ResolvedTier {
  return {
    name: "groq",
    baseUrl: (env("GROQ_BASE_URL") || "https://api.groq.com/openai/v1").replace(/\/+$/, ""),
    model: env("GROQ_MODEL") || "openai/gpt-oss-120b",
    apiKey: env("GROQ_API_KEY"),
    configured: Boolean(env("GROQ_API_KEY")),
  };
}

/** Configured tiers in failover order. Groq is the single tier. */
export function getAiTiers(): AiTier[] {
  const tiers: AiTier[] = [groqTier()].filter((t) => t.configured);
  return tiers;
}

/** True when at least one router tier can serve a request (Groq configured). */
export function isAiConfigured(): boolean {
  return getAiTiers().length > 0;
}

const AI_TIMEOUT_MS = 14_000; // 12–15s hard timeout per Groq call
const MAX_OUTPUT_TOKENS = 1000; // room for complete answers (BM included), no mid-sentence cut-off
const TEMPERATURE = 0.4;

async function readErrorDetail(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as {
      error?: { message?: unknown } | string;
      message?: unknown;
    };
    if (data?.error && typeof data.error === "object" && typeof data.error.message === "string") {
      return data.error.message;
    }
    if (typeof data?.error === "string") return data.error;
    if (typeof data?.message === "string") return data.message;
    return "";
  } catch {
    return "";
  }
}

/** OpenAI-compatible: POST {base}/chat/completions (Authorization: Bearer only). */
export async function callOpenAiCompatibleTier(tier: AiTier, system: string, user: string): Promise<string> {
  const base = tier.baseUrl || "https://api.groq.com/openai/v1";
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${tier.apiKey}` },
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      body: JSON.stringify({
        model: tier.model,
        temperature: TEMPERATURE,
        max_tokens: MAX_OUTPUT_TOKENS,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "AbortError" || name === "TimeoutError") {
      throw new AiProviderError("AI request timed out — no response within 15s");
    }
    throw error;
  }
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    throw new AiProviderError(`AI request failed with HTTP ${res.status}${detail ? ` — ${detail}` : ""}`, res.status);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new AiProviderError("AI returned an empty response");
  return text;
}

/** Dispatch one chat completion to Groq (OpenAI-compatible, Bearer auth). */
export function callTier(tier: AiTier, system: string, user: string): Promise<string> {
  return callOpenAiCompatibleTier(tier, system, user);
}