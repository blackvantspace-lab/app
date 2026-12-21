import Link from "next/link";
import { DragonMark } from "./DragonMark";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="BlackVant home">
      <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-[10px] shadow-[0_0_24px_-6px_rgba(61,255,162,0.55)] ring-1 ring-white/10 transition-transform duration-200 group-hover:scale-105">
        <DragonMark className="h-9 w-9" variant="tile" />
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-[0.02em] text-white">
          BLACK<span className="text-mint">VANT</span>
        </span>
      )}
    </Link>
  );
}
