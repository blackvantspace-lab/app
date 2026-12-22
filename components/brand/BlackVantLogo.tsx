import { cn } from "@/lib/format";

export type BlackVantLogoVariant = "mark" | "horizontal" | "full";

type BlackVantLogoProps = {
  variant?: BlackVantLogoVariant;
  /** Width in CSS pixels; height is derived from the SVG viewBox ratio. */
  size?: number;
  showSubtitle?: boolean;
  className?: string;
};

const WORDMARK_FONT =
  "'Orbitron', 'Rajdhani', 'Space Grotesk', 'Inter', 'Segoe UI', system-ui, sans-serif";

function RingDefs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#10B981" />
        <stop offset="1" stopColor="#00E5CC" />
      </linearGradient>
    </defs>
  );
}

/** Circular badge with geometric dragon crest (shared geometry, viewBox 128). */
function DragonBadge({ ringId, simplified = false }: { ringId: string; simplified?: boolean }) {
  return (
    <g>
      <circle cx="64" cy="64" r="54" fill="#050807" stroke={`url(#${ringId})`} strokeWidth="6" />
      <g fill="#00E5CC">
        {/* horns */}
        <path d="M55 44 L34 20 L42 46 L52 52 Z" />
        <path d="M73 44 L94 20 L86 46 L76 52 Z" />
        {/* center crest */}
        <path d="M64 26 L55 48 L73 48 Z" />
        {/* cheek plates */}
        <path d="M46 54 L22 50 L30 72 L48 74 L44 62 Z" />
        <path d="M82 54 L106 50 L98 72 L80 74 L84 62 Z" />
        {/* lower jaw */}
        <path d="M64 106 L42 84 L50 76 L64 90 L78 76 L86 84 Z" />
        {/* center snout */}
        <path d="M64 50 L72 62 L64 84 L56 62 Z" />
      </g>
      {!simplified && (
        <g fill="#050807">
          {/* center diamond cutout */}
          <polygon points="64,58 70,64 64,72 58,64" />
          {/* eye cutouts */}
          <polygon points="40,58 50,61 47,66 38,62" />
          <polygon points="88,58 78,61 81,66 90,62" />
        </g>
      )}
    </g>
  );
}

export function BlackVantLogo({
  variant = "horizontal",
  size,
  showSubtitle = true,
  className,
}: BlackVantLogoProps) {
  const ringId = "bvRing";

  if (variant === "mark") {
    const dimension = size ?? 40;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 128 128"
        width={dimension}
        height={dimension}
        role="img"
        aria-label="BlackVant"
        className={cn("shrink-0", className)}
      >
        <title>BlackVant</title>
        <desc>Minimal circular BlackVant dragon crest badge.</desc>
        <RingDefs id={ringId} />
        <DragonBadge ringId={ringId} />
      </svg>
    );
  }

  if (variant === "horizontal") {
    const width = size ?? 180;
    const height = Math.round((width * 96) / 360);
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 360 96"
        width={width}
        height={height}
        role="img"
        aria-label="BlackVant"
        className={cn("shrink-0", className)}
      >
        <title>BlackVant</title>
        <desc>BlackVant horizontal logo with circular dragon crest badge and wordmark.</desc>
        <RingDefs id={ringId} />
        <g transform="translate(12 12) scale(0.5625)">
          <DragonBadge ringId={ringId} />
        </g>
        <text
          x="102"
          y="61"
          fill="#FFFFFF"
          fontFamily={WORDMARK_FONT}
          fontSize="35"
          fontWeight="800"
          letterSpacing="3.4"
        >
          BLACKVANT
        </text>
      </svg>
    );
  }

  const width = size ?? 150;
  const height = Math.round((width * 340) / 320);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 320 340"
      width={width}
      height={height}
      role="img"
      aria-label="BlackVant — AI Market Intelligence"
      className={cn("shrink-0", className)}
    >
      <title>BlackVant — AI Market Intelligence</title>
      <desc>BlackVant logo with circular dragon crest badge, wordmark and subtitle.</desc>
      <RingDefs id={ringId} />
      <g transform="translate(84 34) scale(1.1875)">
        <DragonBadge ringId={ringId} />
      </g>
      <text
        x="160"
        y="248"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily={WORDMARK_FONT}
        fontSize="42"
        fontWeight="800"
        letterSpacing="4.2"
      >
        BLACKVANT
      </text>
      {showSubtitle && (
        <text
          x="160"
          y="284"
          textAnchor="middle"
          fill="#7DD3FC"
          fontFamily={WORDMARK_FONT}
          fontSize="12.5"
          fontWeight="600"
          letterSpacing="3.8"
        >
          AI MARKET INTELLIGENCE
        </text>
      )}
    </svg>
  );
}

export function BrandMark({
  size = 40,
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
        <span className="mt-1 text-[7px] font-semibold tracking-[0.34em] text-[#7DD3FC]">
          AI MARKET INTELLIGENCE
        </span>
      )}
    </span>
  );
}
