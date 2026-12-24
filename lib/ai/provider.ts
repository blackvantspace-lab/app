/**
 * BlackVant AI provider layer — white-label "BVsmart AI" in the UI.
 *
 * Tiered model router (see lib/ai/router.ts for the failover loop):
 *
 *   Tier 1 — Gemini (primary): AI_PROVIDER_PRIMARY, GEMINI_BASE_URL,
 *           GEMINI_MODEL, GEMINI_API_KEY; falls back to the legacy
 *           AI_BASE_URL / AI_MODEL / AI_API_KEY when the GEMINI_* vars
 *           are absent.
 *   Tier 2 — Groq (secondary): GROQ_BASE_URL, GROQ_MODEL, GROQ_API_KEY.
 *           TEMPORARILY DISABLED — Groq calls are skipped entirely until
 *           further notice (Groq credentials removed from production).
 *   Tier 3 — DeepSeek (optional): DEEPSEEK_BASE_URL, DEEPSEEK_MODEL,
 *           DEEPSEEK_API_KEY. The tier is skipped entirely when the key
 *           is empty/missing.
 *
 * Auth header rules (exactly one header is ever sent per call):
 *
 * - Gemini surfaces — key starts with "AQ." or the base URL contains
 *   generativelanguage.googleapis.com — authenticate with the
 *   `x-goog-api-key` header on the native generativeLanguage API
 *   (`/v1beta/models/{model}:generateContent`). The OpenAI-compatible
 *   surface rejects "AQ." keys via `Authorization: Bearer` ("Missing or
 *   invalid Authorization header"), and `x-goog-api-key` is never paired
 *   with Bearer here.
 * - Groq & DeepSeek (and any other OpenAI-compatible endpoint) use
 *   `/chat/completions` with `Authorization: Bearer <key>`.
 *
 * Vendor names never reach the UI (the chat labels itself "BVsmart AI")
 * and the system prompt instructs the model to do the same. Provider
 * names are for server logs and the ai_usage table only.
 */

export const AI_LABEL = "BVsmart AI";

export type AiProviderName = "gemini" | "groq" | "deepseek";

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
  /** True when the tier must authenticate with `x-goog-api-key` (Gemini surfaces). */
  useGoogApiKeyHeader: boolean;
}

/** A tier plus whether its env requirements are satisfied. */
type ResolvedTier = AiTier & { configured: boolean };

const env = (name: string): string => (process.env[name] ?? "").trim();

const GOOGLE_AI_ORIGIN = "https://generativelanguage.googleapis.com";

/** Native generativeLanguage origin derived from a (possibly OpenAI-compatible) base URL. */
function geminiOrigin(baseUrl: string): string {
  if (!baseUrl.includes("generativelanguage.googleapis.com")) return GOOGLE_AI_ORIGIN;
  const cut = baseUrl.search(/\/v1beta/);
  return cut > 0 ? baseUrl.slice(0, cut) : GOOGLE_AI_ORIGIN;
}

/**
 * Tier 1 — Gemini. Configured when a key + model resolve from the
 * GEMINI_* vars or the legacy AI_* fallback. "AQ." keys (or any
 * generativelanguage base URL) always use the x-goog-api-key header.
 */
function geminiTier(): ResolvedTier {
  const apiKey = env("GEMINI_API_KEY") || env("AI_API_KEY");
  const baseUrl = env("GEMINI_BASE_URL") || env("AI_BASE_URL");
  const model = env("GEMINI_MODEL") || env("AI_MODEL");
  return {
    name: "gemini",
    baseUrl: baseUrl.replace(/\/+$/, ""),
    model,
    apiKey,
    configured: Boolean(apiKey && model),
    useGoogApiKeyHeader: apiKey.startsWith("AQ.") || baseUrl.includes("generativelanguage.googleapis.com"),
  };
}

/**
 * Tier 2 — Groq (OpenAI-compatible, Bearer).
 * TEMPORARILY DISABLED — Groq credentials were removed from Vercel
 * Production; for now Gemini is the only AI tier. This tier is never
 * configured so the router never calls Groq.
 */
function groqTier(): ResolvedTier {
  return {
    name: "groq",
    baseUrl: (env("GROQ_BASE_URL") || "https://api.groq.com/openai/v1").replace(/\/+$/, ""),
    model: env("GROQ_MODEL") || "llama-3.3-70b-versatile",
    apiKey: env("GROQ_API_KEY"),
    configured: false,
    useGoogApiKeyHeader: false,
  };
}

/** Tier 3 — DeepSeek (optional, OpenAI-compatible, Bearer). Skipped when the key is empty/missing. */
function deepseekTier(): ResolvedTier {
  const apiKey = env("DEEPSEEK_API_KEY");
  return {
    name: "deepseek",
    baseUrl: (env("DEEPSEEK_BASE_URL") || "https://api.deepseek.com/v1").replace(/\/+$/, ""),
    model: env("DEEPSEEK_MODEL") || "deepseek-chat",
    apiKey,
    configured: Boolean(apiKey),
    useGoogApiKeyHeader: false,
  };
}

/**
 * Configured tiers in failover order. Default order is Gemini → Groq →
 * DeepSeek; when AI_PROVIDER_PRIMARY names a configured tier, that tier
 * moves to the front.
 */
export function getAiTiers(): AiTier[] {
  const tiers: AiTier[] = [geminiTier(), groqTier(), deepseekTier()].filter((t) => t.configured);
  const primary = env("AI_PROVIDER_PRIMARY").toLowerCase();
  if (primary === "groq" || primary === "deepseek") {
    const i = tiers.findIndex((t) => t.name === primary);
    if (i > 0) tiers.unshift(...tiers.splice(i, 1));
  }
  return tiers;
}

/** True when at least one router tier can serve a request. */
export function isAiConfigured(): boolean {
  return getAiTiers().length > 0;
}

const AI_TIMEOUT_MS = 14_000; // 12–15s hard timeout per Gemini call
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

/** Native Gemini: POST /v1beta/models/{model}:generateContent (x-goog-api-key only). */
export async function callGeminiTier(tier: AiTier, system: string, user: string): Promise<string> {
  const url = `${geminiOrigin(tier.baseUrl)}/v1beta/models/${encodeURIComponent(tier.model)}:generateContent`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": tier.apiKey },
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature: TEMPERATURE, maxOutputTokens: MAX_OUTPUT_TOKENS },
      }),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "AbortError" || name === "TimeoutError") {
      throw new AiProviderError("AI request timed out — no response from Gemini within 15s");
    }
    throw error;
  }
  if (!res.ok) {
    const detail = await readErrorDetail(res);
    throw new AiProviderError(`AI request failed with HTTP ${res.status}${detail ? ` — ${detail}` : ""}`, res.status);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new AiProviderError("AI returned an empty response");
  return text;
}

/** OpenAI-compatible: POST {base}/chat/completions (Authorization: Bearer only). */
export async function callOpenAiCompatibleTier(tier: AiTier, system: string, user: string): Promise<string> {
  const base = tier.baseUrl || "https://api.openai.com/v1";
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

/** Dispatch one chat completion to the tier's surface (Gemini-native vs OpenAI-compatible). */
export function callTier(tier: AiTier, system: string, user: string): Promise<string> {
  return tier.useGoogApiKeyHeader ? callGeminiTier(tier, system, user) : callOpenAiCompatibleTier(tier, system, user);
}