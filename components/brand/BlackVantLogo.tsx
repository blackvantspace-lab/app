import Image from "next/image";
import { cn } from "@/lib/format";

export type BlackVantLogoVariant = "mark" | "horizontal" | "full";

type BlackVantLogoProps = {
  variant?: BlackVantLogoVariant;
  /** Emblem diameter in CSS pixels. Text scales proportionally. */
  size?: number;
  showSubtitle?: boolean;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
};

const MARK_SRC = "/brand/blackvant-mark-bronze-dark.jpg";
const HORIZONTAL_SRC = "/brand/blackvant-logo-horizontal.png";
const HORIZONTAL_WIDTH = 900;
const HORIZONTAL_HEIGHT = 367;
const MARK_BG = "#030405";

function MarkBadge({
  size,
  priority = false,
  className,
}: {
  size: number;
  priority?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full",
        className,
      )}
      style={{ width: size, height: size, backgroundColor: MARK_BG }}
    >
      <Image
        src={MARK_SRC}
        alt=""
        width={size}
        height={size}
        priority={priority}
        draggable={false}
        className="h-full w-full select-none object-contain"
      />
    </span>
  );
}

export function BlackVantLogo({
  variant = "horizontal",
  size,
  showSubtitle = true,
  className,
  imageClassName,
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
        <MarkBadge size={dimension} priority={priority} />
      </span>
    );
  }

  if (variant === "horizontal") {
    return (
      <span
        role="img"
        aria-label="BlackVant — AI Market Intelligence"
        className={cn("inline-flex min-w-0 max-w-full items-center justify-start", className)}
      >
        <Image
          src={HORIZONTAL_SRC}
          alt=""
          width={HORIZONTAL_WIDTH}
          height={HORIZONTAL_HEIGHT}
          priority={priority}
          draggable={false}
          className={cn(
            "w-auto max-w-[215px] select-none object-contain object-left mix-blend-screen",
            imageClassName ?? "h-[34px] sm:h-[38px] lg:h-[40px]",
          )}
        />
      </span>
    );
  }

  const markSize = size ?? 88;
  const wordSize = Math.max(16, Math.round(markSize * 0.28));
  const subtitleSize = Math.max(7, Math.round(markSize * 0.095));
  return (
    <span
      role="img"
      aria-label="BlackVant — AI Market Intelligence"
      className={cn("inline-flex flex-col items-center text-center", className)}
    >
      <MarkBadge size={markSize} priority={priority} />
      <span
        aria-hidden="true"
        className="mt-3 whitespace-nowrap font-display font-extrabold uppercase leading-none tracking-[0.2em] text-white"
        style={{ fontSize: wordSize }}
      >
        BLACKVANT
      </span>
      {showSubtitle && (
        <span
          aria-hidden="true"
          className="mt-2 whitespace-nowrap font-semibold uppercase tracking-[0.32em] text-[#00E5CC]"
          style={{ fontSize: subtitleSize }}
        >
          AI MARKET INTELLIGENCE
        </span>
      )}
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
      <span className="font-display text-[17px] font-extrabold tracking-[0.16em]">BLACKVANT</span>
      {showSubtitle && (
        <span className="mt-1 text-[7px] font-semibold tracking-[0.32em] text-[#00E5CC]">
          AI MARKET INTELLIGENCE
        </span>
      )}
    </span>
  );
}
