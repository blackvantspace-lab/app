import Link from "next/link";
import { DragonMark } from "./DragonMark";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="BlackVant home">
      <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-gradient-to-br from-[#7dffc2] to-[#12d98a] shadow-[0_0_24px_-6px_rgba(61,255,162,0.75)] transition-transform duration-200 group-hover:scale-105">
        <DragonMark className="h-[23px] w-[23px]" tone="ink" />
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-[0.02em] text-white">
          BLACK<span className="text-mint">VANT</span>
        </span>
      )}
    </Link>
  );
}
