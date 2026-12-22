import { cn } from "@/lib/format";
import type { DataMode } from "@/lib/types";

const MODE_STYLES: Record<DataMode, { label: string; tooltip: string; badge: string; dot: string }> = {
  live: {
    label: "LIVE DATA",
    tooltip: "BVS Live Feed",
    badge: "border-mint/30 bg-mint/10 text-mint",
    dot: "bg-mint animate-pulse-dot",
  },
  delayed: {
    label: "DELAYED DATA",
    tooltip: "Indicative/delayed reference feed — not execution pricing.",
    badge: "border-bronze/35 bg-bronze/10 text-bronze-2",
    dot: "bg-amber",
  },
  demo: {
    label: "INDICATIVE DATA",
    tooltip: "Indicative/delayed reference feed — not execution pricing.",
    badge: "border-line bg-white/[0.04] text-muted",
    dot: "bg-muted",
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
  return MODE_STYLES[mode]?.label ?? "INDICATIVE DATA";
}
