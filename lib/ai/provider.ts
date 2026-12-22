/**
 * BlackVant AI provider layer — white-label "BVsmart AI" in the UI.
 *
 * Two supported surfaces:
 *
 * 1. Gemini — selected when the API key starts with "AQ." or when
 *    AI_BASE_URL points at generativelanguage.googleapis.com.
 *    "AQ." keys are rejected by Gemini's OpenAI-compatible surface
 *    (`/v1beta/openai/...`): that surface only authenticates via
 *    `Authorization: Bearer` and answers "Missing or invalid Authorization
 *    header" when given `x-goog-api-key` alone. Gemini keys must therefore
 *    be sent as `x-goog-api-key` on the native generativeLanguage API
 *    (`/v1beta/models/{model}:generateContent`). No `Authorization: Bearer`
 *    header is ever sent on that path.
 *
 * 2. Any other provider (DeepSeek, Groq, OpenRouter, …) — OpenAI-compatible
 *    `/chat/completions` authenticated with `Authorization: Bearer <key>`.
 *
 * Vendor names never reach the UI (the chat labels itself "BVsmart AI") and
 * the system prompt instructs the model to do the same.
 */

export const AI_LABEL = "BVsmart AI";

export class AiProviderError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "AiProviderError";
    this.status = status;
  }
}

export interface AiProviderConfig {
  provider: string;
  /** Normalized base URL without trailing slash ("" → default endpoint). */
  baseUrl: string;
  model: string;
  apiKey: string;
  /** True when the key must travel in `x-goog-api-key` (Gemini surfaces). */
  useGoogApiKeyHeader: boolean;
}

export function getAiProviderConfig(): AiProviderConfig {
  const apiKey = (process.env.AI_API_KEY ?? process.env.OPENAI_API_KEY ?? "").trim();
  const baseUrl = (process.env.AI_BASE_URL ?? "").trim().replace(/\/+$/, "");
  const model = (process.env.AI_MODEL ?? "").trim();
  const provider = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();

  // Format-specific rules (take precedence over URL-matching):
  // - Keys starting with "AIza" (classic Google API key format) always use
  //   Authorization: Bearer, even if the base URL points at Gemini.
  // - Keys starting with "AQ." always use the native x-goog-api-key header on
  //   the generativelanguage endpoint (the OpenAI-compatible surface rejects
  //   Bearer and returns "Missing or invalid Authorization header").
  const isAQ = apiKey.startsWith("AQ.");
  const isLegacyGoogle = apiKey.startsWith("AIza");
  const useGoogApiKeyHeader =
    !isLegacyGoogle && (isAQ || baseUrl.includes("generativelanguage.googleapis.com") || provider === "gemini");

  return {
    provider: provider || (useGoogApiKeyHeader ? "gemini" : "openai"),
    baseUrl,
    model,
    apiKey,
    useGoogApiKeyHeader,
  };
}
// Safety: only one auth header is ever sent per call — the Gemini path
// uses x-goog-api-key exclusively, the OpenAI-compatible path uses
// Authorization: Bearer exclusively. No overlap.
export function isAiConfigured(): boolean {
  const c = getAiProviderConfig();
  return c.apiKey.length > 0 && c.model.length > 0;
}

const AI_TIMEOUT_MS = 45_000;
const MAX_OUTPUT_TOKENS = 700;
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

/** Native Gemini: POST /v1beta/models/{model}:generateContent (x-goog-api-key). */
async function chatGemini(system: string, user: string): Promise<string> {
  const c = getAiProviderConfig();
  const origin = c.baseUrl.includes("generativelanguage.googleapis.com")
    ? c.baseUrl.split("/v1beta")[0]
    : "https://generativelanguage.googleapis.com";
  const url = `${origin}/v1beta/models/${encodeURIComponent(c.model)}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": c.apiKey },
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature: TEMPERATURE, maxOutputTokens: MAX_OUTPUT_TOKENS },
    }),
  });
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

/** OpenAI-compatible: POST {base}/chat/completions (Authorization: Bearer). */
async function chatOpenAiCompatible(system: string, user: string): Promise<string> {
  const c = getAiProviderConfig();
  const base = c.baseUrl || "https://api.openai.com/v1";
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${c.apiKey}` },
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    body: JSON.stringify({
      model: c.model,
      temperature: TEMPERATURE,
      max_tokens: MAX_OUTPUT_TOKENS,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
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

/**
 * One chat completion.
 *
 * Throws `AiProviderError` on HTTP errors, timeouts or empty replies. Error
 * messages are for server logs — routes must reply to clients with a generic
 * message (white-label).
 */
export async function aiChat(system: string, user: string): Promise<string> {
  const c = getAiProviderConfig();
  if (!c.apiKey || !c.model) throw new AiProviderError("AI is not configured");
  return c.useGoogApiKeyHeader ? chatGemini(system, user) : chatOpenAiCompatible(system, user);
}