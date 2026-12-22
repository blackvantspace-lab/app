import { SIGNAL_LABELS, cn } from "@/lib/format";
import type { SignalType } from "@/lib/types";

const STYLES: Record<SignalType, string> = {
  STRONG_BUY: "bg-mint/15 text-mint border-mint/35",
  BUY: "bg-mint/[0.07] text-[#8fffc8] border-mint/20",
  NEUTRAL: "bg-white/[0.04] text-muted border-white/10",
  SELL: "bg-bear/[0.08] text-[#ff8fa3] border-bear/25",
  STRONG_SELL: "bg-bear/20 text-[#ff7d97] border-bear/40",
};

const DOTS: Record<SignalType, string> = {
  STRONG_BUY: "bg-mint",
  BUY: "bg-mint/80",
  NEUTRAL: "bg-muted/70",
  SELL: "bg-bear/80",
  STRONG_SELL: "bg-bear",
};

export function SignalBadge({
  signal,
  size = "sm",
  className,
}: {
  signal: SignalType;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap transition-all duration-200 hover:-translate-y-px hover:brightness-110",
        STYLES[signal],
        size === "sm" && "px-2.5 py-1 text-[11px]",
        size === "md" && "px-3 py-1.5 text-xs",
        size === "lg" && "px-4 py-2 text-sm",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", DOTS[signal])} />
      {SIGNAL_LABELS[signal]}
    </span>
  );
}

export function BiasPill({ bias, children }: { bias: "bullish" | "bearish" | "neutral"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
        bias === "bullish" && "border-mint/25 bg-mint/10 text-mint",
        bias === "bearish" && "border-bear/25 bg-bear/10 text-bear",
        bias === "neutral" && "border-white/10 bg-white/5 text-muted",
      )}
    >
      {children}
    </span>
  );
}
