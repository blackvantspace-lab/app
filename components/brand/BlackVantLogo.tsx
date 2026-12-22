import Image from "next/image";
import { cn } from "@/lib/format";

export type BlackVantLogoVariant = "mark" | "horizontal" | "full";

type BlackVantLogoProps = {
  variant?: BlackVantLogoVariant;
  /** Emblem diameter in CSS pixels for mark/full variants. */
  size?: number;
  /** Compact horizontal lockup for constrained rails (e.g. members sidebar). */
  compact?: boolean;
  showSubtitle?: boolean;
  className?: string;
  wordmarkClassName?: string;
  priority?: boolean;
};

const EMBLEM_SRC = "/brand/blackvant-emblem-circle.png";
const EMBLEM_PX = 256;

function EmblemImage({
  size,
  priority = false,
  className,
}: {
  size: number;
  priority?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={EMBLEM_SRC}
      alt=""
      width={EMBLEM_PX}
      height={EMBLEM_PX}
      priority={priority}
      draggable={false}
      className={cn("shrink-0 select-none object-contain", className)}
      style={className ? undefined : { width: size, height: size }}
    />
  );
}

export function BlackVantLogo({
  variant = "horizontal",
  size,
  compact = false,
  showSubtitle = true,
  className,
  wordmarkClassName,
  priority = false,
}: BlackVantLogoProps) {
  if (variant === "mark") {
    const dimension = size ?? 36;
    return (
      <span
        role="img"
        aria-label="BlackVant"
        className={cn("inline-flex shrink-0 items-center justify-center", className)}
      >
        <EmblemImage size={dimension} priority={priority} />
      </span>
    );
  }

  if (variant === "horizontal") {
    return (
      <span
        role="img"
        aria-label="BlackVant — AI Market Intelligence"
        className={cn(
          "inline-flex min-w-0 max-w-full items-center",
          compact ? "gap-2" : "gap-2.5 sm:gap-3",
          className,
        )}
      >
        <EmblemImage
          size={compact ? 28 : 36}
          priority={priority}
          className={
            compact
              ? "h-7 w-7 shrink-0 object-contain"
              : "h-8 w-8 shrink-0 object-contain sm:h-9 sm:w-9"
          }
        />
        <span aria-hidden="true" className="flex min-w-0 flex-col justify-center">
          <span
            className={cn(
              compact
                ? "whitespace-nowrap font-display text-[13px] leading-none font-bold tracking-[0.16em] text-white uppercase"
                : "whitespace-nowrap font-display text-sm leading-none font-bold tracking-[0.18em] text-white uppercase sm:text-base",
              wordmarkClassName,
            )}
          >
            BLACKVANT
          </span>
          {showSubtitle && (
            <span className="mt-1.5 hidden text-[9px] leading-none font-semibold tracking-[0.22em] text-[#00E5CC] uppercase sm:block">
              AI MARKET INTELLIGENCE
            </span>
          )}
        </span>
      </span>
    );
  }

  const emblemSize = Math.min(44, Math.max(40, size ?? 44));
  return (
    <span
      role="img"
      aria-label="BlackVant — AI Market Intelligence"
      className={cn("inline-flex max-w-full min-w-0 items-center gap-2.5 text-left sm:gap-3", className)}
    >
      <EmblemImage size={emblemSize} priority={priority} />
      <span aria-hidden="true" className="flex min-w-0 flex-col justify-center">
        <span className="whitespace-nowrap font-display text-base leading-none font-bold tracking-[0.2em] text-white uppercase sm:text-lg">
          BLACKVANT
        </span>
        {showSubtitle && (
          <span className="mt-1.5 text-[9px] leading-none font-semibold tracking-[0.2em] text-[#00E5CC] uppercase sm:text-[10px] sm:tracking-[0.24em]">
            AI MARKET INTELLIGENCE
          </span>
        )}
      </span>
    </span>
  );
}

export function BrandMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return <BlackVantLogo variant="mark" size={size} className={className} />;
}

export function BrandWordmark({
  showSubtitle = true,
  className,
}: {
  showSubtitle?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex flex-col leading-none text-white", className)}
      aria-label="BlackVant — AI Market Intelligence"
    >
      <span className="font-display text-[17px] font-extrabold tracking-[0.18em]">BLACKVANT</span>
      {showSubtitle && (
        <span className="mt-1 text-[9px] font-semibold tracking-[0.22em] text-[#00E5CC]">
          AI MARKET INTELLIGENCE
        </span>
      )}
    </span>
  );
}
