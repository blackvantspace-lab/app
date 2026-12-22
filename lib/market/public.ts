import type { Analysis, DataMode, Quote } from "@/lib/types";
import type { MarketHistoryResult } from "./types";

/**
 * Neutral, white-label feed labels safe to expose to the browser.
 * Internal provider names stay server-side for routing, debugging and server logs.
 */
export function publicFeedLabel(mode: DataMode): string {
  if (mode === "live") return "BVS Live Feed";
  if (mode === "delayed") return "BVS Delayed Feed";
  return "BVS Indicative Feed";
}

export function whiteLabelQuote(quote: Quote): Quote {
  return {
    ...quote,
    source: publicFeedLabel(quote.dataMode),
    provider: publicFeedLabel(quote.dataMode),
  };
}

export function whiteLabelAnalysis(analysis: Analysis): Analysis {
  return {
    ...analysis,
    source: publicFeedLabel(analysis.dataMode),
    provider: publicFeedLabel(analysis.dataMode),
  };
}

export function whiteLabelHistory(result: MarketHistoryResult): MarketHistoryResult {
  return {
    ...result,
    source: publicFeedLabel(result.dataMode),
    provider: publicFeedLabel(result.dataMode),
  };
}

export function summarizeDataModes(modes: DataMode[]): DataMode {
  const unique = new Set(modes);
  if (unique.size === 0) return "demo";
  if (unique.size === 1) return modes[0];
  if (unique.has("demo")) return "demo";
  if (unique.has("delayed")) return "delayed";
  return "live";
}
