import { cn } from "@/lib/format";
import type { DataMode } from "@/lib/types";

const MODE_STYLES: Record<DataMode, { label: string; tooltip: string; badge: string; dot: string }> = {
  live: {
    label: "LIVE DATA",
    tooltip: "BVS Live Feed — real-time execution-grade pricing.",
    badge: "border-mint/30 bg-mint/10 text-mint",
    dot: "bg-mint animate-pulse-dot",
  },
  delayed: {
    label: "BV MARKET INTELLIGENCE",
    tooltip: "BV Market Intelligence — indicative/reference pricing for analysis only. Not execution pricing and not live market data. May be cached or delayed depending on feed availability.",
    badge: "border-amber-400/30 bg-amber-400/10 text-amber-300",
    dot: "bg-amber-400",
  },
  demo: {
    label: "BV MARKET INTELLIGENCE",
    tooltip: "BV Market Intelligence — simulated engine data for analysis only. Not execution pricing or live market data.",
    badge: "border-amber-400/30 bg-amber-400/10 text-amber-300",
    dot: "bg-amber-400",
  },
};

export function DataModeBadge({
  mode,
  className,
  compact = false,
}: {
  mode: DataMode;
  className?: string;
  compact?: boolean;
}) {
  const style = MODE_STYLES[mode] ?? MODE_STYLES.demo;
  const title = `${style.label} · ${style.tooltip}`;
  return (
    <span
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] whitespace-nowrap",
        compact ? "px-2" : "px-2.5",
        style.badge,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} aria-hidden="true" />
      {style.label}
    </span>
  );
}

export function modeLabel(mode: DataMode): string {
  return MODE_STYLES[mode]?.label ?? "BV MARKET INTELLIGENCE";
}
