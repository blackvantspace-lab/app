import Link from "next/link";
import { IconArrow, IconSearch } from "@/components/Icons";

export default function NotFound() {
  return (
    <div className="relative mx-auto flex max-w-3xl flex-col items-center px-4 py-28 text-center sm:px-6">
      <div className="absolute left-1/2 top-10 -z-10 h-72 w-[560px] -translate-x-1/2 rounded-full bg-mint/[0.1] blur-[110px]" aria-hidden="true" />
      <span className="num font-display text-7xl font-bold text-mint/30 sm:text-8xl">404</span>
      <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
        This ticker isn&apos;t on our tape.
      </h1>
      <p className="mt-4 max-w-lg text-base leading-relaxed text-muted">
        The page or instrument you&apos;re looking for doesn&apos;t exist. Head back to the watchlist to explore all 22
        instruments across forex, crypto and stocks.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/markets" className="btn btn-primary">
          <IconSearch className="h-4 w-4" />
          Explore markets
        </Link>
        <Link href="/" className="btn btn-ghost">
          Back to home <IconArrow className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
