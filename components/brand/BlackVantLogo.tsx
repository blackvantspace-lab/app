import { cn } from "@/lib/format";

export type BlackVantLogoVariant = "full" | "horizontal" | "mark";

type LogoProps = {
  variant?: BlackVantLogoVariant;
  /** Width in CSS pixels; height is derived from the SVG viewBox. */
  size?: number;
  showSubtitle?: boolean;
  className?: string;
  glow?: boolean;
  title?: string;
  /** Monochrome currentColor version for light/print contexts. */
  mono?: boolean;
  idPrefix?: string;
};

function EmblemDefs({ p, mono, glow }: { p: string; mono?: boolean; glow?: boolean }) {
  if (mono) return null;
  return (
    <defs>
      <linearGradient id={`${p}-cyan`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00F5D4" />
        <stop offset="48%" stopColor="#00E5CC" />
        <stop offset="100%" stopColor="#0EA5E9" />
      </linearGradient>
      <linearGradient id={`${p}-cyan-bright`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#E6FFFC" />
        <stop offset="55%" stopColor="#7DFFF1" />
        <stop offset="100%" stopColor="#00E5CC" />
      </linearGradient>
      <linearGradient id={`${p}-deep`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#10B981" stopOpacity="0.88" />
      </linearGradient>
      <linearGradient id={`${p}-emerald`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#34D399" />
        <stop offset="100%" stopColor="#10B981" />
      </linearGradient>
      <linearGradient id={`${p}-dark`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0B3038" />
        <stop offset="100%" stopColor="#03161B" />
      </linearGradient>
      <radialGradient id={`${p}-aura`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#00E5CC" stopOpacity="0.26" />
        <stop offset="58%" stopColor="#0EA5E9" stopOpacity="0.09" />
        <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
      </radialGradient>
      {glow && (
        <filter id={`${p}-glow`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      )}
    </defs>
  );
}

function LeftEmblem({
  p,
  mono,
  simplified,
  glow,
}: {
  p: string;
  mono?: boolean;
  simplified?: boolean;
  glow?: boolean;
}) {
  const cyan = mono ? "currentColor" : `url(#${p}-cyan)`;
  const cyanBright = mono ? "currentColor" : `url(#${p}-cyan-bright)`;
  const emerald = mono ? "currentColor" : `url(#${p}-emerald)`;
  const dark = mono ? "currentColor" : `url(#${p}-dark)`;
  const deep = mono ? "currentColor" : `url(#${p}-deep)`;

  return (
    <g>
      {/* horn / ear blade */}
      <path
        d="M99 91 C88 66 78 42 60 13 C82 31 102 51 119 72 Z"
        fill={cyan}
        stroke={mono ? "currentColor" : "#7DFFF1"}
        strokeWidth={simplified ? 1.8 : 1.1}
        strokeLinejoin="round"
      />
      {!simplified && (
        <path
          d="M101 80 C93 62 83 44 71 29 C88 43 101 59 113 76 Z"
          fill={cyanBright}
          opacity={mono ? 0.35 : 0.5}
        />
      )}

      {/* helmet / cheek silhouette */}
      <path
        d="M128 78 L98 90 L70 120 L80 146 L56 166 L87 167 L101 203 L117 190 L128 232 Z"
        fill={dark}
        stroke={cyan}
        strokeWidth={simplified ? 2.6 : 1.7}
        strokeLinejoin="round"
        opacity={mono ? 0.6 : 1}
      />

      {/* forehead plate */}
      <path d="M128 86 L101 102 L86 128 L106 144 L128 128 Z" fill={cyan} opacity={mono ? 0.9 : 0.96} />

      {/* angular cheek plate */}
      <path
        d="M88 130 L61 143 L77 160 L70 184 L96 170 L121 200 L112 166 L128 146 L106 144 Z"
        fill={deep}
        stroke={mono ? "currentColor" : "#00E5CC"}
        strokeWidth={simplified ? 1.4 : 0.75}
        strokeLinejoin="round"
        opacity={mono ? 0.7 : 0.94}
      />

      {!simplified && (
        <path d="M80 146 L56 166 L87 167 L84 158 Z" fill={emerald} opacity={mono ? 0.45 : 0.92} />
      )}

      {/* jaw / fang */}
      <path d="M128 178 L116 190 L121 214 L128 232 Z" fill={cyan} />
      {!simplified && (
        <path d="M112 182 L102 197 L111 196 L118 184 Z" fill={cyanBright} opacity={mono ? 0.45 : 0.88} />
      )}

      {/* brow shadow + sharp eye */}
      <path d="M90 122 L123 100 L121 108 L98 128 Z" fill={mono ? "currentColor" : "#021419"} opacity={mono ? 0.35 : 0.68} />
      <path
        d="M99 119 L119 109 L115 118 L104 124 Z"
        fill={mono ? "currentColor" : "#EFFFFF"}
        stroke={mono ? "currentColor" : "#00F5D4"}
        strokeWidth="0.8"
      />

      {/* snout bridge */}
      <path d="M128 126 L111 146 L121 158 L128 150 Z" fill={cyanBright} opacity={mono ? 0.6 : 0.9} />

      {/* circuit traces + nodes */}
      {!simplified && (
        <>
          <g
            fill="none"
            stroke={mono ? "currentColor" : "#00F5D4"}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={mono ? 0.55 : 0.95}
          >
            <path d="M113 68 L102 54 L102 33" />
            <path d="M101 76 L86 63 L74 63" />
            <path d="M79 132 L57 141 L42 158" />
            <path d="M93 175 L79 191 L60 196" />
            <path d="M118 94 L106 106 L106 116" />
          </g>
          <g fill={mono ? "currentColor" : "#00F5D4"}>
            <circle cx="102" cy="33" r="2.2" />
            <circle cx="74" cy="63" r="2" />
            <circle cx="42" cy="158" r="2.2" />
            <circle cx="60" cy="196" r="2" />
            <circle cx="106" cy="116" r="1.8" />
          </g>
          <g fill={mono ? "currentColor" : "#031A20"}>
            <circle cx="102" cy="33" r="1" />
            <circle cx="42" cy="158" r="1" />
          </g>
        </>
      )}

      {/* simplified icon traces (no fine detail) */}
      {simplified && (
        <>
          <g fill="none" stroke={mono ? "currentColor" : "#00F5D4"} strokeWidth="3" strokeLinecap="round">
            <path d="M104 70 L96 48 L96 30" />
            <path d="M78 138 L54 148" />
          </g>
          <g fill={mono ? "currentColor" : "#7DFFF1"}>
            <circle cx="96" cy="30" r="3.2" />
            <circle cx="54" cy="148" r="3.2" />
          </g>
        </>
      )}

      {glow && !mono && <circle cx="128" cy="124" r="118" fill={`url(#${p}-aura)`} opacity="0.55" />}
    </g>
  );
}

function Emblem({
  p,
  mono,
  simplified,
  glow,
}: {
  p: string;
  mono?: boolean;
  simplified?: boolean;
  glow?: boolean;
}) {
  return (
    <g filter={glow && !mono ? `url(#${p}-glow)` : undefined}>
      <LeftEmblem p={p} mono={mono} simplified={simplified} glow={glow} />
      <g transform="translate(256 0) scale(-1 1)">
        <LeftEmblem p={p} mono={mono} simplified={simplified} />
      </g>
      {/* central crest / nose / fang */}
      <path
        d="M128 58 L118 82 L128 94 L138 82 Z"
        fill={mono ? "currentColor" : `url(#${p}-cyan)`}
      />
      <path
        d="M128 150 L120 160 L128 168 L136 160 Z"
        fill={mono ? "currentColor" : `url(#${p}-cyan-bright)`}
      />
      <path
        d="M128 186 L121 208 L128 222 L135 208 Z"
        fill={mono ? "currentColor" : `url(#${p}-cyan)`}
        stroke={mono ? "currentColor" : `url(#${p}-cyan-bright)`}
        strokeWidth="0.7"
      />
    </g>
  );
}

export function BlackVantLogo({
  variant = "horizontal",
  size,
  showSubtitle = true,
  className,
  glow = false,
  title = "BlackVant — AI Market Intelligence",
  mono = false,
  idPrefix,
}: LogoProps) {
  const p = idPrefix ?? `bv-logo-${variant}${mono ? "-mono" : ""}`;
  const width = size ?? (variant === "full" ? 160 : variant === "horizontal" ? 200 : 40);
  const height =
    variant === "full"
      ? Math.round((width * 520) / 480)
      : variant === "horizontal"
        ? Math.round((width * 140) / 560)
        : width;

  if (variant === "mark") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 256 256"
        width={width}
        height={height}
        role="img"
        aria-label={title}
        className={cn("shrink-0", mono && "text-current", className)}
      >
        <title>{title}</title>
        <desc>BlackVant cyber wolf-dragon emblem with cyan circuit traces.</desc>
        <EmblemDefs p={p} mono={mono} glow={glow} />
        <Emblem p={p} mono={mono} glow={glow} />
      </svg>
    );
  }

  const wordmarkFamily =
    "'Orbitron', 'Rajdhani', 'Space Grotesk', 'Inter', 'Segoe UI', system-ui, sans-serif";

  if (variant === "horizontal") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 560 140"
        width={width}
        height={height}
        role="img"
        aria-label={title}
        className={cn("shrink-0", mono && "text-current", className)}
      >
        <title>{title}</title>
        <desc>BlackVant horizontal logo: cyber wolf-dragon emblem, BLACKVANT wordmark and AI MARKET INTELLIGENCE subtitle.</desc>
        <EmblemDefs p={p} mono={mono} glow={glow} />
        <g transform="translate(10.56 11.76) scale(0.48)">
          <Emblem p={p} mono={mono} glow={glow} />
        </g>
        <text
          x="154"
          y="73"
          fill={mono ? "currentColor" : "#FFFFFF"}
          fontFamily={wordmarkFamily}
          fontSize="44"
          fontWeight="800"
          letterSpacing="5.2"
        >
          BLACKVANT
        </text>
        {showSubtitle && (
          <text
            x="155"
            y="100"
            fill={mono ? "currentColor" : "#7DD3FC"}
            fontFamily={wordmarkFamily}
            fontSize="12.5"
            fontWeight="600"
            letterSpacing="3.9"
            opacity={mono ? 0.7 : 0.95}
          >
            AI MARKET INTELLIGENCE
          </text>
        )}
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 480 520"
      width={width}
      height={height}
      role="img"
      aria-label={title}
      className={cn("shrink-0", mono && "text-current", className)}
    >
      <title>{title}</title>
      <desc>BlackVant full logo: cybersecurity wolf-dragon head with circuit traces, BLACKVANT wordmark and AI MARKET INTELLIGENCE subtitle.</desc>
      <EmblemDefs p={p} mono={mono} glow={glow} />
      <g transform="translate(28.8 -7.45) scale(1.65)">
        <Emblem p={p} mono={mono} glow={glow} />
      </g>
      <text
        x="240"
        y="434"
        textAnchor="middle"
        fill={mono ? "currentColor" : "#FFFFFF"}
        fontFamily={wordmarkFamily}
        fontSize="52"
        fontWeight="800"
        letterSpacing="6"
      >
        BLACKVANT
      </text>
      {showSubtitle && (
        <>
          <path
            d="M148 454 H332"
            stroke={mono ? "currentColor" : `url(#${p}-cyan)`}
            strokeWidth="1.5"
            opacity="0.45"
          />
          <text
            x="240"
            y="482"
            textAnchor="middle"
            fill={mono ? "currentColor" : "#7DD3FC"}
            fontFamily={wordmarkFamily}
            fontSize="14"
            fontWeight="600"
            letterSpacing="4.6"
            opacity={mono ? 0.7 : 0.95}
          >
            AI MARKET INTELLIGENCE
          </text>
        </>
      )}
    </svg>
  );
}

export function BrandMark(props: Omit<LogoProps, "variant">) {
  return <BlackVantLogo {...props} variant="mark" />;
}

export function BrandWordmark({
  showSubtitle = true,
  className,
  mono = false,
}: {
  showSubtitle?: boolean;
  className?: string;
  mono?: boolean;
}) {
  return (
    <span
      className={cn("inline-flex flex-col leading-none", mono ? "text-current" : "text-white", className)}
      aria-label="BlackVant — AI Market Intelligence"
    >
      <span className="font-display text-[17px] font-extrabold tracking-[0.16em]">BLACKVANT</span>
      {showSubtitle && (
        <span
          className={cn(
            "mt-1 text-[7px] font-semibold tracking-[0.34em]",
            mono ? "opacity-70" : "text-[#7DD3FC]",
          )}
        >
          AI MARKET INTELLIGENCE
        </span>
      )}
    </span>
  );
}
