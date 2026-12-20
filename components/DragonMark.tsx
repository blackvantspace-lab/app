/**
 * BlackVant dragon crest.
 *
 * A faceted, front-facing dragon head whose horns form a subtle "V".
 * The same geometry is used for the navbar logo, the favicon and the
 * standalone brand assets in /public/brand.
 */

export const DRAGON_HEAD_PATH =
  "M6 4 L24 26 L33 29 L22 33 L30 42 L26 55 L34 63 L35 71 L42 67 L48 79 L54 67 L61 71 L62 63 L70 55 L66 42 L74 33 L63 29 L72 26 L90 4 L64 18 L48 10 L32 18 Z";

export const DRAGON_FACETS = {
  forehead: "M32 18 L48 10 L64 18 L57 27 L48 23 L39 27 Z",
  browLeft: "M30 33 L45 37 L38 40 Z",
  browRight: "M66 33 L51 37 L58 40 Z",
  snout: "M39 40 L57 40 L61 51 L48 61 L35 51 Z",
  eyeLeft: "M32 41 L42.5 43.6 L33 46.5 Z",
  eyeRight: "M64 41 L53.5 43.6 L63 46.5 Z",
  nostrilLeft: "M43 51 L46 50.2 L44.9 53.4 Z",
  nostrilRight: "M53 51 L50 50.2 L51.1 53.4 Z",
  fangLeft: "M41.5 60 L45 60 L43.4 67 Z",
  fangRight: "M54.5 60 L51 60 L52.6 67 Z",
} as const;

type Tone = "mint" | "ink";

/**
 * `tone="ink"` draws the crest in near-black with mint eyes/fangs — used on the
 * bright mint tile. `tone="mint"` draws the full faceted crest — used on dark
 * backgrounds.
 */
export function DragonMark({
  className,
  tone = "ink",
  gradientId = "bv-dragon-mint",
}: {
  className?: string;
  tone?: Tone;
  gradientId?: string;
}) {
  const eye = tone === "ink" ? "#3dffa2" : "#04140c";
  const fang = tone === "ink" ? "#3dffa2" : "#04140c";

  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true" focusable="false">
      {tone === "mint" && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#a6ffda" />
            <stop offset=".48" stopColor="#3dffa2" />
            <stop offset="1" stopColor="#0aa96b" />
          </linearGradient>
        </defs>
      )}
      <path d={DRAGON_HEAD_PATH} fill={tone === "ink" ? "#04140c" : `url(#${gradientId})`} />
      {tone === "mint" && (
        <>
          <path d={DRAGON_FACETS.forehead} fill="#04140c" opacity=".2" />
          <path d={DRAGON_FACETS.browLeft} fill="#04140c" opacity=".3" />
          <path d={DRAGON_FACETS.browRight} fill="#04140c" opacity=".3" />
          <path d={DRAGON_FACETS.snout} fill="#04140c" opacity=".15" />
          <path d={DRAGON_FACETS.nostrilLeft} fill="#04140c" opacity=".75" />
          <path d={DRAGON_FACETS.nostrilRight} fill="#04140c" opacity=".75" />
        </>
      )}
      <path d={DRAGON_FACETS.eyeLeft} fill={eye} />
      <path d={DRAGON_FACETS.eyeRight} fill={eye} />
      <path d={DRAGON_FACETS.fangLeft} fill={fang} opacity={tone === "ink" ? ".7" : ".92"} />
      <path d={DRAGON_FACETS.fangRight} fill={fang} opacity={tone === "ink" ? ".7" : ".92"} />
    </svg>
  );
}
