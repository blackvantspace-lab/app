/**
 * BlackVant AI provider layer — white-label "BVsmart AI" in the UI.
 *
 * Tiered model router using `fetch` directly (no vendor SDK):
 *
 *   Tier 1 — Gemini: GEMINI_BASE_URL, GEMINI_MODEL, GEMINI_API_KEY.
 *           POST ${GEMINI_BASE_URL}/models/{model}:generateContent with
 *           x-goog-api-key: ${GEMINI_API_KEY} (never Authorization: Bearer).
 *   Tier 2 — Groq (OpenAI-compatible failover): GROQ_BASE_URL, GROQ_MODEL,
 *           GROQ_API_KEY. POST ${GROQ_BASE_URL}/chat/completions with
 *           Authorization: Bearer ${GROQ_API_KEY}.
 *
 * Set AI_PROVIDER_PRIMARY=gemini (default) or groq to move that tier to
 * the front of failover order. A missing key means that tier is skipped.
 * If no tier is configured, `isAiConfigured()` returns false and the
 * rules engine answers instead (no AI call, no charge).
 *
 * Vendor names never reach the UI (the chat labels itself "BVsmart AI")
 * and the system prompt instructs the model to do the same. Provider
 * names are for server logs and the ai_usage table only.
 */

export const AI_LABEL = "BVsmart AI";

export type AiProviderName = "groq" | "gemini";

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
 * Tier 1 — Gemini (native generateContent, x-goog-api-key auth).
 * Configured when GEMINI_API_KEY resolves. Defaults to gemini-2.5-flash.
 */
function geminiTier(): ResolvedTier {
  return {
    name: "gemini",
    baseUrl: (env("GEMINI_BASE_URL") || "https://generativelanguage.googleapis.com/v1beta").replace(/\/+$/, ""),
    model: env("GEMINI_MODEL") || "gemini-2.5-flash",
    apiKey: env("GEMINI_API_KEY"),
    configured: Boolean(env("GEMINI_API_KEY")),
  };
}

/**
 * Tier 2 — Groq (OpenAI-compatible, Bearer auth).
 * Configured when GROQ_API_KEY resolves.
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

/** Configured tiers in failover order. Gemini first, then Groq. */
export function getAiTiers(): AiTier[] {
  const primary = env("AI_PROVIDER_PRIMARY");
  const tiers: AiTier[] = [geminiTier(), groqTier()].filter((t) => t.configured);
  if (primary === "groq") tiers.sort((a, b) => (a.name === "groq" ? -1 : b.name === "groq" ? 1 : 0));
  return tiers;
}

/** True when at least one router tier can serve a request (Gemini or Groq configured). */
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

/** Gemini native: POST {base}/models/{model}:generateContent (x-goog-api-key only). */
export async function callGeminiTier(tier: AiTier, system: string, user: string): Promise<string> {
  const url = `${tier.baseUrl}/models/${encodeURIComponent(tier.model)}:generateContent`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": tier.apiKey },
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ parts: [{ text: user }] }],
        generationConfig: { temperature: TEMPERATURE, maxOutputTokens: MAX_OUTPUT_TOKENS },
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
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (data.error?.message) throw new AiProviderError(`Gemini: ${data.error.message}`, res.status);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) throw new AiProviderError("AI returned an empty response");
  return text;
}

/** Dispatch one chat completion to the right tier (fetch directly, no vendor SDK). */
export function callTier(tier: AiTier, system: string, user: string): Promise<string> {
  if (tier.name === "gemini") return callGeminiTier(tier, system, user);
  return callOpenAiCompatibleTier(tier, system, user);
}