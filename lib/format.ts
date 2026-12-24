export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function formatNumber(value: number, decimals = 2): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPrice(value: number, decimals: number, prefix = ""): string {
  return `${prefix}${formatNumber(value, decimals)}`;
}

export function formatSigned(value: number, decimals = 2): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${formatNumber(Math.abs(value), decimals)}`;
}

export function formatPct(value: number, decimals = 2): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(decimals)}%`;
}

export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e12) return `${(value / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return value.toFixed(2);
}

export function timeAgo(timestamp: number, now = Date.now()): string {
  const seconds = Math.max(1, Math.floor((now - timestamp) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export const SIGNAL_LABELS: Record<string, string> = {
  STRONG_BUY: "Strong Buy",
  BUY: "Buy",
  NEUTRAL: "Neutral",
  SELL: "Sell",
  STRONG_SELL: "Strong Sell",
};

export const MARKET_LABEL: Record<string, string> = {
  forex: "Forex",
  crypto: "Crypto",
  stocks: "Stocks",
};

export type Tone = "bull" | "bear" | "neutral";

export function changeTone(value: number): Tone {
  if (value > 0) return "bull";
  if (value < 0) return "bear";
  return "neutral";
}

/**
 * Watchlist colour theme: positive -> blue, negative -> red, neutral -> slate.
 * Charts and the topbar keep their mint/bull accents; this tone is for the
 * watchlist surfaces (heatmap tiles, watchlist rows, legend) where the
 * blue-positive / red-negative palette is the approved one.
 */
export function changeColorClass(pct: number): string {
  if (pct > 0) return "text-sky-400";
  if (pct < 0) return "text-bear";
  return "text-slate-400";
}

export function formatUpdatedTime(timestamp?: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return "";
  return `${new Date(timestamp).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  })} UTC`;
}
