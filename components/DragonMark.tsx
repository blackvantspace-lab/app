/**
 * BlackVant emblem mark — geometric dragon/crest with V-chart motif.
 * Theme-adapted (mint/obsidian) from the master brand emblem.
 */
export function DragonMark({
  className,
  variant = "tile",
}: {
  className?: string;
  /** "tile" = dark tile bg (for standalone/icon use), "bare" = emblem only */
  variant?: "tile" | "bare";
}) {
  const id = "bv";
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="42%" r="72%">
          <stop offset="0%" stopColor="#0d1821" />
          <stop offset="100%" stopColor="#04070c" />
        </radialGradient>
        <linearGradient id={`${id}-mint`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a6ffda" />
          <stop offset="45%" stopColor="#3dffa2" />
          <stop offset="100%" stopColor="#0ea86a" />
        </linearGradient>
        <linearGradient id={`${id}-deep`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#34e89a" />
          <stop offset="100%" stopColor="#0a6645" />
        </linearGradient>
        <linearGradient id={`${id}-silver`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f5fbf8" />
          <stop offset="50%" stopColor="#c9ddd4" />
          <stop offset="100%" stopColor="#6f8a7f" />
        </linearGradient>
        <linearGradient id={`${id}-v`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f4fff9" />
          <stop offset="50%" stopColor="#d7ebe2" />
          <stop offset="100%" stopColor="#8aa99a" />
        </linearGradient>
      </defs>
      {variant === "tile" && <rect width="512" height="512" rx="108" fill={`url(#${id}-bg)`} />}
      <g transform="translate(256 270) scale(0.82) translate(-400 -340)">
        <polygon points="400,150 250,415 550,415" fill="none" stroke={`url(#${id}-silver)`} strokeWidth="7" strokeLinejoin="miter" opacity="0.45" />
        <polyline points="295,355 258,415 330,415" fill="none" stroke={`url(#${id}-silver)`} strokeWidth="9" strokeLinecap="square" />
        <polyline points="505,355 542,415 470,415" fill="none" stroke={`url(#${id}-silver)`} strokeWidth="9" strokeLinecap="square" />
        <polygon points="400,148 372,198 386,198 400,173 414,198 428,198" fill={`url(#${id}-silver)`} />
        <polygon points="354,185 376,225 390,225" fill={`url(#${id}-silver)`} />
        <polygon points="446,185 424,225 410,225" fill={`url(#${id}-silver)`} />
        <polygon points="365,205 344,242 355,250 374,218" fill={`url(#${id}-silver)`} opacity="0.7" />
        <polygon points="435,205 456,242 445,250 426,218" fill={`url(#${id}-silver)`} opacity="0.7" />
        <g>
          <polygon points="222,168 332,262 315,282 240,220" fill={`url(#${id}-mint)`} stroke="#04140c" strokeWidth="1.5" />
          <polygon points="232,235 322,300 308,318 252,278" fill={`url(#${id}-mint)`} stroke="#04140c" strokeWidth="1.5" />
          <polygon points="258,295 328,338 318,354 275,326" fill={`url(#${id}-deep)`} stroke="#5cffb0" strokeWidth="1" />
        </g>
        <g>
          <polygon points="578,168 468,262 485,282 560,220" fill={`url(#${id}-mint)`} stroke="#04140c" strokeWidth="1.5" />
          <polygon points="568,235 478,300 492,318 548,278" fill={`url(#${id}-mint)`} stroke="#04140c" strokeWidth="1.5" />
          <polygon points="542,295 472,338 482,354 525,326" fill={`url(#${id}-deep)`} stroke="#5cffb0" strokeWidth="1" />
        </g>
        <g>
          <polygon points="400,395 378,478 400,502 422,478" fill={`url(#${id}-deep)`} stroke="#5cffb0" strokeWidth="1.5" />
          <polygon points="376,385 352,458 370,472 390,400" fill={`url(#${id}-deep)`} stroke="#5cffb0" strokeWidth="1.2" />
          <polygon points="424,385 448,458 430,472 410,400" fill={`url(#${id}-deep)`} stroke="#5cffb0" strokeWidth="1.2" />
          <polygon points="354,378 326,440 344,448 368,388" fill={`url(#${id}-deep)`} stroke="#5cffb0" strokeWidth="1" opacity="0.85" />
          <polygon points="446,378 474,440 456,448 432,388" fill={`url(#${id}-deep)`} stroke="#5cffb0" strokeWidth="1" opacity="0.85" />
        </g>
        <g stroke="#3dffa2" strokeWidth="2.5" opacity="0.9" fill="none">
          <polyline points="305,295 335,315 352,350 375,388 400,415 425,388 448,350 465,315 495,295" />
        </g>
        <g fill="#7dffc2">
          <circle cx="305" cy="295" r="5" />
          <circle cx="352" cy="350" r="5" />
          <circle cx="400" cy="415" r="5.5" />
          <circle cx="448" cy="350" r="5" />
          <circle cx="495" cy="295" r="5" />
        </g>
        <g fill="#3dffa2" stroke="#3dffa2" strokeWidth="1.8">
          <line x1="305" y1="382" x2="305" y2="425" />
          <rect x="301" y="392" width="8" height="22" rx="1" />
          <line x1="322" y1="368" x2="322" y2="410" />
          <rect x="318" y="376" width="8" height="24" rx="1" />
          <line x1="339" y1="354" x2="339" y2="392" />
          <rect x="335" y="362" width="8" height="18" rx="1" />
          <line x1="461" y1="354" x2="461" y2="392" />
          <rect x="457" y="362" width="8" height="18" rx="1" />
          <line x1="478" y1="368" x2="478" y2="410" />
          <rect x="474" y="376" width="8" height="24" rx="1" />
          <line x1="495" y1="382" x2="495" y2="425" />
          <rect x="491" y="392" width="8" height="22" rx="1" />
        </g>
        <g>
          <path d="M372,248 L412,248 C425,248 434,254 437,264 C428,263 422,268 421,274 C416,271 408,274 405,280 L398,325 L376,288 C374,274 378,260 385,254 L372,248 Z" fill={`url(#${id}-mint)`} stroke="#04140c" strokeWidth="1.5" />
          <polygon points="402,258 416,257 410,263" fill="#04140c" />
          <circle cx="408" cy="259" r="1.5" fill="#eafff5" />
        </g>
        <polygon points="222,168 290,224 400,368 510,224 578,168 400,398" fill={`url(#${id}-v)`} stroke="#04140c" strokeWidth="2" />
        <polygon points="256,196 290,224 400,368 510,224 544,196 400,382" fill={`url(#${id}-deep)`} opacity="0.9" />
        <polygon points="274,210 296,229 400,360 504,229 526,210 400,372" fill="#3dffa2" opacity="0.85" />
        <polygon points="315,245 400,352 485,245 470,235 400,324 330,235" fill="#0a1410" />
      </g>
    </svg>
  );
}
