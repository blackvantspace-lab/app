import Link from "next/link";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center" aria-label="BlackVant home">
      {compact ? (
        <BlackVantLogo variant="mark" size={36} className="transition-transform duration-200 group-hover:scale-105" />
      ) : (
        <BlackVantLogo variant="horizontal" size={166} className="h-auto w-[150px] transition-transform duration-200 group-hover:scale-[1.02]" />
      )}
    </Link>
  );
}
