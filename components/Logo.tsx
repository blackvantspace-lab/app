import Link from "next/link";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="BlackVant home">
      <span className="relative grid h-8 w-8 place-items-center rounded-[10px] bg-gradient-to-br from-[#7dffc2] to-[#12d98a] shadow-[0_0_24px_-6px_rgba(61,255,162,0.75)] transition-transform duration-200 group-hover:scale-105">
        <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" aria-hidden="true">
          <path d="M4.5 5.5h4L12 15l3.5-9.5h4L13.8 19h-3.6L4.5 5.5Z" fill="#04140c" />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-[0.02em] text-white">
          BLACK<span className="text-mint">VANT</span>
        </span>
      )}
    </Link>
  );
}
