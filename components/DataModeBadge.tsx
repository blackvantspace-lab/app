import { cn } from "@/lib/format";
import type { DataMode } from "@/lib/types";

const MODE_STYLES: Record<DataMode, { label: string; badge: string; dot: string }> = {
  live: {
    label: "LIVE DATA",
    badge: "border-mint/30 bg-mint/10 text-mint",
    dot: "bg-mint animate-pulse-dot",
  },
  delayed: {
    label: "DELAYED",
    badge: "border-amber-400/30 bg-amber-400/10 text-amber-200",
    dot: "bg-amber",
  },
  demo: {
    label: "DEMO DATA",
    badge: "border-line bg-white/[0.04] text-muted",
    dot: "bg-amber",
  },
};

export function DataModeBadge({
  mode,
  source,
  className,
  compact = false,
}: {
  mode: DataMode;
  source?: string;
  className?: string;
  compact?: boolean;
}) {
  const style = MODE_STYLES[mode] ?? MODE_STYLES.demo;
  const title = source ? `${style.label} · ${source}` : style.label;
  return (
    <span
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap",
        style.badge,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} aria-hidden="true" />
      {style.label}
      {source && !compact && (
        <span className="hidden font-medium normal-case tracking-normal opacity-75 sm:inline">
          · {source}
        </span>
      )}
    </span>
  );
}

export function modeLabel(mode: DataMode): string {
  return MODE_STYLES[mode]?.label ?? "DEMO DATA";
}
