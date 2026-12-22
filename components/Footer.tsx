import Link from "next/link";
import { RISK_DISCLAIMER } from "@/lib/seo";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";

const COLUMN_HEADING = "text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-300/80";
const FOOTER_LINK =
  "inline-flex min-h-[40px] items-center text-sm text-slate-400 transition-colors hover:text-white focus-visible:text-mint";

export function Footer() {
  return (
    <footer className="relative mt-10 w-full max-w-full overflow-hidden border-t border-white/10 bg-[#030405]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-bronze/60 to-transparent" aria-hidden="true" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-24 w-[min(680px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.05] blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto w-full max-w-7xl box-border px-4 pb-8 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
          <div className="min-w-0 max-w-sm">
            <Link href="/" aria-label="BlackVant home" className="inline-flex max-w-full">
              <BlackVantLogo variant="full" />
            </Link>
            <p className="mt-3 max-w-sm break-words text-sm leading-relaxed text-slate-300 sm:text-base">
              Institutional-grade AI market intelligence for Forex, Crypto &amp; Stocks.
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:w-auto lg:min-w-[500px] lg:grid-cols-3">
            <nav aria-label="Platform">
              <p className={COLUMN_HEADING}>Platform</p>
              <ul className="mt-1.5 flex flex-col">
                <li><Link href="/markets" className={FOOTER_LINK}>Markets</Link></li>
                <li><Link href="/screener" className={FOOTER_LINK}>Screener</Link></li>
                <li><Link href="/ai" className={FOOTER_LINK}>AI Analyst</Link></li>
                <li><Link href="/terminal" className={FOOTER_LINK}>Terminal</Link></li>
                <li><Link href="/pricing" className={FOOTER_LINK}>Pricing</Link></li>
              </ul>
            </nav>

            <nav aria-label="Company and legal">
              <p className={COLUMN_HEADING}>Company</p>
              <ul className="mt-1.5 flex flex-col">
                <li><Link href="/about" className={FOOTER_LINK}>About</Link></li>
                <li><Link href="/privacy" className={FOOTER_LINK}>Privacy</Link></li>
                <li><Link href="/terms" className={FOOTER_LINK}>Terms</Link></li>
                <li><Link href="/risk-disclosure" className={FOOTER_LINK}>Risk</Link></li>
              </ul>
            </nav>

            <nav aria-label="Support" className="col-span-2 sm:col-span-1">
              <p className={COLUMN_HEADING}>Support</p>
              <ul className="mt-1.5 flex flex-col">
                <li>
                  <a href="mailto:support@blackvant.space" className={FOOTER_LINK}>
                    Contact Support
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </div>

        <div id="risk-disclaimer" className="mt-7 scroll-mt-24 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3.5">
          <p className="text-[11px] leading-relaxed text-slate-500">
            <span className="font-medium text-slate-400">Risk Disclaimer.</span> {RISK_DISCLAIMER}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-slate-500">
          <p>&copy; {new Date().getFullYear()} BlackVant Space</p>
          <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-2 gap-y-0">
            <a href="mailto:support@blackvant.space" className="inline-flex min-h-[36px] items-center transition-colors hover:text-white">Support</a>
            <span aria-hidden="true">·</span>
            <Link href="/privacy" className="inline-flex min-h-[36px] items-center transition-colors hover:text-white">Privacy</Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms" className="inline-flex min-h-[36px] items-center transition-colors hover:text-white">Terms</Link>
            <span aria-hidden="true">·</span>
            <Link href="/risk-disclosure" className="inline-flex min-h-[36px] items-center transition-colors hover:text-white">Risk</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
