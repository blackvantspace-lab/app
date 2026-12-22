import type { DataMode, Market } from "@/lib/types";
import { DataModeBadge } from "./DataModeBadge";

function marketLabel(markets: Market[]): string {
  const hasForex = markets.includes("forex");
  const hasStocks = markets.includes("stocks");
  if (hasForex && hasStocks) return "FX & Stocks";
  return markets
    .map((m) => (m === "forex" ? "FX" : m === "crypto" ? "Crypto" : "Stocks"))
    .join(" & ");
}

/**
 * Honest segmented feed legend: each mode is tied to the asset classes where
 * it applies (e.g. LIVE DATA · Crypto / DEMO DATA · FX & Stocks).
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
    <span className={className ?? "inline-flex flex-wrap items-center gap-x-2 gap-y-1"}>
      {groups.map((group, index) => (
        <span key={group.mode} className="inline-flex items-center gap-1.5">
          {index > 0 && <span className="text-[10px] text-faint" aria-hidden="true">/</span>}
          <DataModeBadge mode={group.mode} compact />
          <span className="text-[10px] font-medium text-muted">· {group.label}</span>
        </span>
      ))}
    </span>
  );
}
