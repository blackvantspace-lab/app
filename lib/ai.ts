import { formatPct, formatPrice, MARKET_LABEL, SIGNAL_LABELS } from "./format";
import { findInstruments } from "./instruments";
import { getAllAnalyses } from "./providers";
import type { Analysis } from "./types";
import { aiChatRouted, type AiRouterResult } from "./ai/router";

/**
 * BlackVant AI Analyst — marketed white-label as "BVsmart AI".
 *
 * - If any AI tier is configured (see lib/ai/provider.ts + lib/ai/router.ts),
 *   the question is answered by that LLM using fresh engine output as
 *   ground-truth context, with server-side failover Gemini → Groq → DeepSeek.
 *   Auth header selection (x-goog-api-key vs Bearer) lives in provider.ts.
 * - Otherwise a built-in rules-based analyst composes the answer directly
 *   from the BlackVant engine, so the feature works with zero API keys.
 */

const SYSTEM_PROMPT = `You are BVsmart AI, a concise, objective markets analyst for a fintech platform covering forex, crypto and stocks.
Rules:
- Use ONLY the market context provided. Never invent prices, indicators or news.
- Be balanced, factual and readable. Use short sections and bullet points.
- Always answer in the same language the user wrote in (if the user writes in Malay/Bahasa Melayu, answer in Malay).
- Always mention that signals are technical/algorithmic and not financial advice.
- Keep answers under 260 words unless the user asks for more depth.
- Do not use markdown tables; plain text bullets are best.
- Never name or reference any underlying AI vendor or model; you are BVsmart AI.`;

function fmt(price: number, a: Analysis): string {
  return formatPrice(price, a.decimals, a.prefix);
}

export function analysisToContext(a: Analysis): string {
  const i = a.indicators;
  return [
    `${a.symbol} (${a.name}, ${MARKET_LABEL[a.market]}) — ${a.timeframe} timeframe — data: ${a.source} (${a.dataMode})`,
    `Price ${fmt(a.price, a)} (${formatPct(a.changePct)} session) | Signal: ${SIGNAL_LABELS[a.signal]} | Score: ${a.score > 0 ? "+" : ""}${a.score}/100 | Confidence: ${a.confidence}%`,
    `RSI ${i.rsi.toFixed(1)} | MACD ${fmt(i.macd, a)} vs signal ${fmt(i.macdSignal, a)} (hist ${fmt(i.macdHist, a)}) | EMA20 ${fmt(i.ema20, a)} | EMA50 ${fmt(i.ema50, a)} | EMA200 ${fmt(i.ema200, a)} | Stoch %K ${i.stochK.toFixed(1)} / %D ${i.stochD.toFixed(1)} | Bollinger %B ${(i.pctB * 100).toFixed(0)}% | ATR ${fmt(i.atr, a)}`,
    `Levels: support ${fmt(a.levels.support, a)}, resistance ${fmt(a.levels.resistance, a)} | ${a.plan.direction === "long" ? "Long" : "Short"} plan: entry ${fmt(a.plan.entry, a)}, stop ${fmt(a.plan.stopLoss, a)}, TP1 ${fmt(a.plan.takeProfit1, a)}, TP2 ${fmt(a.plan.takeProfit2, a)}`,
    `Reasons: ${a.reasons.map((r) => `[${r.label}] ${r.detail}`).join(" ")}`,
  ].join("\n");
}

function overviewLines(all: Analysis[]): string {
  const sorted = [...all].sort((a, b) => b.score - a.score);
  const bullish = all.filter((a) => a.score >= 15);
  const bearish = all.filter((a) => a.score <= -15);
  const neutral = all.length - bullish.length - bearish.length;
  const movers = [...all].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
  return [
    `Market breadth across ${all.length} instruments (1D): ${bullish.length} bullish · ${neutral} neutral · ${bearish.length} bearish.`,
    "",
    "Top bullish engine readings:",
    ...sorted.slice(0, 4).map((a) => `• ${a.symbol} — ${SIGNAL_LABELS[a.signal]} (score ${a.score > 0 ? "+" : ""}${a.score}, ${a.confidence}% confidence) at ${fmt(a.price, a)} (${formatPct(a.changePct)})`),
    "",
    "Top bearish engine readings:",
    ...sorted.slice(-4).reverse().map((a) => `• ${a.symbol} — ${SIGNAL_LABELS[a.signal]} (score ${a.score > 0 ? "+" : ""}${a.score}, ${a.confidence}% confidence) at ${fmt(a.price, a)} (${formatPct(a.changePct)})`),
    "",
    "Biggest movers this session:",
    ...movers.slice(0, 4).map((a) => `• ${a.symbol} ${formatPct(a.changePct)} — ${fmt(a.price, a)}`),
  ].join("\n");
}

function symbolBlock(a: Analysis): string {
  const i = a.indicators;
  const lines = [
    `${a.symbol} · ${a.name} — ${SIGNAL_LABELS[a.signal].toUpperCase()} · score ${a.score > 0 ? "+" : ""}${a.score}/100 · ${a.confidence}% confidence (${a.timeframe})`,
    `Price ${fmt(a.price, a)} (${formatPct(a.changePct)} session) · RSI ${i.rsi.toFixed(1)} · MACD hist ${fmt(i.macdHist, a)} · EMA trend ${i.ema20 > i.ema50 && i.ema50 > i.ema200 ? "bullish stack" : i.ema20 < i.ema50 && i.ema50 < i.ema200 ? "bearish stack" : "mixed"}`,
    "",
    a.summary,
    "",
    "Key factors:",
    ...a.reasons.slice(0, 5).map((r) => `• ${r.label}: ${r.detail}`),
    "",
    `Levels: support ${fmt(a.levels.support, a)} · resistance ${fmt(a.levels.resistance, a)} · pivot ${fmt(a.levels.pivot, a)}`,
    `${a.plan.direction === "long" ? "Long-bias" : "Short-bias"} plan (illustrative): entry ${fmt(a.plan.entry, a)} · stop ${fmt(a.plan.stopLoss, a)} · TP1 ${fmt(a.plan.takeProfit1, a)} · TP2 ${fmt(a.plan.takeProfit2, a)}`,
  ];
  return lines.join("\n");
}

function localReply(message: string, all: Analysis[], mentioned: Analysis[]): string {
  const parts: string[] = [];
  const lower = message.toLowerCase();

  if (mentioned.length > 0) {
    parts.push(mentioned.slice(0, 3).map(symbolBlock).join("\n\n————————————\n\n"));
  } else {
    parts.push(`MARKET PULSE\n\n${overviewLines(all)}`);
  }

  if (mentioned.length === 0 && /(buy|sell|opportunit|pick|idea|trade|signal|trade|long|short)/.test(lower)) {
    parts.push(
      "How to read this: scores above +15 favour buyers, below −15 favour sellers, and between −15 and +15 is a no-trade / neutral zone. Confidence reflects how much the seven factors agree with each other.",
    );
  }

  parts.push(
    "Ask me about any ticker — for example “Analyse BTCUSD”, “Compare EURUSD and GBPUSD” or “What are the strongest signals in crypto?”",
    "Technical/algorithmic analysis on live, delayed or indicative reference data — not financial advice.",
  );
  return parts.join("\n\n");
}

/**
 * Fresh engine ground-truth for a user message, plus the rules-engine answer
 * to that message (used as the zero-key fallback and "Rules Engine Preview").
 */
export interface AiContextBundle {
  /** Engine context handed to the LLM. */
  context: string;
  /** Rules-engine answer for the same message. */
  rulesReply: string;
  /** Engine data mode ("demo" = simulated, "delayed" = REST polling). */
  dataMode: string;
  source: string;
}

export async function buildContextBundle(message: string): Promise<AiContextBundle> {
  const all = await getAllAnalyses("1D");
  const found = findInstruments(message);
  const symbols = new Set(found.map((i) => i.symbol));
  const mentioned = all.filter((a) => symbols.has(a.symbol));

  let context: string;
  if (mentioned.length > 0) {
    context = mentioned.slice(0, 3).map(analysisToContext).join("\n\n");
  } else {
    const sorted = [...all].sort((a, b) => Math.abs(b.score) - Math.abs(a.score)).slice(0, 6);
    context = `${overviewLines(all)}\n\nEngine details for the highest-conviction names:\n\n${sorted.map(analysisToContext).join("\n\n")}`;
  }
  context += `\n\nNote: market data mode is "${all[0]?.dataMode ?? "demo"}" from source "${all[0]?.source ?? "Indicative"}" (demo = simulated data, delayed = REST polling).`;

  return {
    context,
    rulesReply: localReply(message, all, mentioned),
    dataMode: all[0]?.dataMode ?? "demo",
    source: all[0]?.source ?? "Indicative",
  };
}

/**
 * Ask the AI model router (see lib/ai/router.ts for tier/failover logic and
 * lib/ai/provider.ts for endpoint/header rules). Returns the reply plus the
 * routing metadata (provider, model, failover_from, latency) that the route
 * records in ai_usage.
 *
 * Throws `AiRouterError` when every configured tier failed — the caller is
 * responsible for refunding the charge when this throws.
 */
export async function llmReply(message: string, context: string): Promise<AiRouterResult> {
  return aiChatRouted(
    SYSTEM_PROMPT,
    `MARKET CONTEXT (from the BlackVant engine):\n${context}\n\nUser question: ${message}`,
  );
}
