import { cn } from "@/lib/format";
import type { DataMode, Market } from "@/lib/types";

function marketLabel(markets: Market[]): string {
  const hasForex = markets.includes("forex");
  const hasStocks = markets.includes("stocks");
  if (hasForex && hasStocks) return "FX/Stocks";
  return markets
    .map((m) => (m === "forex" ? "FX" : m === "crypto" ? "Crypto" : "Stocks"))
    .join("/");
}

const SHORT_LABEL: Record<DataMode, string> = { live: "LIVE", delayed: "BV MARKET INTELLIGENCE", demo: "BV MARKET INTELLIGENCE" };
const LONG_LABEL: Record<DataMode, string> = { live: "LIVE DATA", delayed: "BV MARKET INTELLIGENCE", demo: "BV MARKET INTELLIGENCE" };
const PILL_STYLE: Record<DataMode, string> = {
  live: "border-mint/30 bg-mint/10 text-mint",
  delayed: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  demo: "border-amber-400/30 bg-amber-400/10 text-amber-300",
};
const DOT_STYLE: Record<DataMode, string> = {
  live: "bg-mint animate-pulse-dot",
  delayed: "bg-amber-400",
  demo: "bg-amber-400",
};

/**
 * Compact, honest segmented feed legend: each mode is tied to the asset classes
 * where it applies (e.g. "LIVE CRYPTO" + "BV MARKET INTELLIGENCE FX/STOCKS").
 */
export function FeedModeLegend({
  items,
  className,
}: {
  items: Array<{ dataMode: DataMode; market: Market }>;
  className?: string;
}) {
  const order: DataMode[] = ["live", "delayed", "demo"];
  const groups = order.flatMap((mode) => {
    const markets = Array.from(
      new Set(items.filter((item) => item.dataMode === mode).map((item) => item.market)),
    );
    return markets.length ? [{ mode, label: marketLabel(markets) }] : [];
  });

  if (!groups.length) return null;

  return (
    <span className={className ?? "flex min-w-0 flex-wrap items-center gap-1.5"}>
      {groups.map((group) => (
        <span
          key={group.mode}
          title={`${LONG_LABEL[group.mode]} · ${group.label}`}
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] leading-none font-semibold uppercase tracking-[0.06em] whitespace-nowrap",
            PILL_STYLE[group.mode],
          )}
        >
          <span className={cn("h-1 w-1 rounded-full", DOT_STYLE[group.mode])} aria-hidden="true" />
          {SHORT_LABEL[group.mode]} {group.label}
        </span>
      ))}
    </span>
  );
}
