import { formatPct, formatPrice, MARKET_LABEL, SIGNAL_LABELS } from "./format";
import { findInstruments } from "./instruments";
import { getAllAnalyses } from "./providers";
import type { Analysis } from "./types";

/**
 * BlackVant AI Analyst.
 *
 * - If OPENAI_API_KEY is configured, the question is answered by an
 *   OpenAI-compatible LLM using fresh engine output as ground-truth context.
 * - Otherwise a built-in rules-based analyst composes the answer directly
 *   from the BlackVant engine, so the feature works with zero API keys.
 */

const SYSTEM_PROMPT = `You are BlackVant AI Analyst, a concise, objective markets analyst for a fintech platform covering forex, crypto and stocks.
Rules:
- Use ONLY the market context provided. Never invent prices, indicators or news.
- Be balanced, factual and readable. Use short sections and bullet points.
- Always mention that signals are technical/algorithmic and not financial advice.
- Keep answers under 260 words unless the user asks for more depth.
- Do not use markdown tables; plain text bullets are best.`;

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

async function llmReply(message: string, context: string): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 700,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `MARKET CONTEXT (from the BlackVant engine):\n${context}\n\nUser question: ${message}` },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function answerQuestion(message: string): Promise<{ reply: string; engine: "llm" | "rules" }> {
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

  const llm = await llmReply(message, context);
  if (llm) return { reply: llm, engine: "llm" };
  return { reply: localReply(message, all, mentioned), engine: "rules" };
}
