import { SIGNAL_LABELS } from "./format";
import type { SignalType } from "./types";

/** Keeps the illustrative BTCUSD community example aligned with the live engine signal. */
export function btcCommunityExample(signal: SignalType, score: number): {
  sentiment: "bullish" | "bearish" | "neutral";
  body: string;
} {
  const scoreText = `${score > 0 ? "+" : ""}${score}`;
  const label = SIGNAL_LABELS[signal];
  if (signal === "SELL" || signal === "STRONG_SELL") {
    return {
      sentiment: "bearish",
      body: `BTCUSD is trading below the EMA50 on the 1D and the engine reads ${label} at ${scoreText}/100. I'm treating rallies into resistance as risk rather than adding while price stays below the EMA50. Illustrative example only.`,
    };
  }
  if (signal === "BUY" || signal === "STRONG_BUY") {
    return {
      sentiment: "bullish",
      body: `BTCUSD is holding above the EMA50 on the 1D and the engine reads ${label} at ${scoreText}/100. As long as the 20-bar support holds, I treat dips as accumulation zones rather than exits. Illustrative example only.`,
    };
  }
  return {
    sentiment: "neutral",
    body: `BTCUSD is trading around the EMA50 on the 1D and the engine reads Neutral at ${scoreText}/100. I'm waiting for a confirmed close before choosing a direction. Illustrative example only.`,
  };
}
