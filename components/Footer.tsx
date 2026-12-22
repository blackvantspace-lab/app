import Link from "next/link";
import { RISK_DISCLAIMER } from "@/lib/seo";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";

const COLUMN_HEADING = "text-[11px] font-semibold uppercase tracking-[0.16em] text-[#94a3b8]";
const FOOTER_LINK =
  "inline-flex min-h-[40px] items-center text-sm text-muted transition-colors hover:text-mint focus-visible:text-mint";

export function Footer() {
  return (
    <footer className="relative mt-16 border-t border-line bg-ink-2/60">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 lg:grid-cols-12 lg:gap-8">
          {/* Brand / operator identity */}
          <div className="col-span-2 md:col-span-4 lg:col-span-4">
            <Link href="/" aria-label="BlackVant home" className="inline-flex">
              <BlackVantLogo variant="full" size={88} />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              AI market intelligence for forex, crypto and stocks. Transparent 7-factor signals, risk context and an AI
              Analyst built to show its work.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-faint">
              <span className="font-medium text-muted">BlackVant — AI Market Intelligence</span>
              <br />
              Operated by BlackVant Space · blackvant.space
            </p>
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Asset classes">
              {["Forex", "Crypto", "Stocks"].map((m) => (
                <span key={m} className="rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-muted">
                  {m}
                </span>
              ))}
            </div>
          </div>

          {/* Platform */}
          <nav aria-label="Platform" className="lg:col-span-2">
            <p className={COLUMN_HEADING}>PLATFORM</p>
            <ul className="mt-2 text-sm text-muted">
              <li><Link href="/markets" className={FOOTER_LINK}>Markets</Link></li>
              <li><Link href="/screener" className={FOOTER_LINK}>Screener</Link></li>
              <li><Link href="/ai" className={FOOTER_LINK}>AI Analyst</Link></li>
              <li><Link href="/terminal" className={FOOTER_LINK}>Terminal</Link></li>
              <li><Link href="/pricing" className={FOOTER_LINK}>Pricing</Link></li>
              <li><Link href="/community" className={FOOTER_LINK}>Community</Link></li>
            </ul>
          </nav>

          {/* Markets */}
          <nav aria-label="Markets" className="lg:col-span-2">
            <p className={COLUMN_HEADING}>MARKETS</p>
            <ul className="mt-2 text-sm text-muted">
              <li><Link href="/markets?market=forex" className={FOOTER_LINK}>Forex</Link></li>
              <li><Link href="/markets?market=crypto" className={FOOTER_LINK}>Crypto</Link></li>
              <li><Link href="/markets?market=stocks" className={FOOTER_LINK}>Stocks</Link></li>
              <li><Link href="/screener" className={FOOTER_LINK}>Signal screener</Link></li>
              <li><Link href="/register" className={FOOTER_LINK}>Create account</Link></li>
            </ul>
          </nav>

          {/* Support & Legal */}
          <nav aria-label="Support and legal" className="lg:col-span-2">
            <p className={COLUMN_HEADING}>SUPPORT &amp; LEGAL</p>
            <ul className="mt-2 text-sm text-muted">
              <li>
                <a href="mailto:support@blackvant.space" className={FOOTER_LINK}>
                  Contact Support
                </a>
              </li>
              <li><Link href="/about" className={FOOTER_LINK}>About</Link></li>
              <li><Link href="/privacy" className={FOOTER_LINK}>Privacy</Link></li>
              <li><Link href="/terms" className={FOOTER_LINK}>Terms</Link></li>
              <li><Link href="/risk-disclosure" className={FOOTER_LINK}>Risk Disclosure</Link></li>
            </ul>
          </nav>

          {/* Developers */}
          <div className="col-span-1 md:col-span-1 lg:col-span-2">
            <p className={COLUMN_HEADING}>DEVELOPERS</p>
            <ul className="mt-2 text-sm text-muted">
              <li><Link href="/docs" className={FOOTER_LINK}>API Documentation</Link></li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-faint">
              Real-time, delayed, and simulated market feeds routed by the BlackVant engine. Private API routes are not
              indexed.
            </p>
          </div>
        </div>

        <div id="risk-disclaimer" className="mt-8 scroll-mt-24 rounded-2xl border border-line bg-white/[0.02] p-4 sm:p-5">
          <p className="text-xs leading-relaxed text-faint">
            <span className="font-semibold text-muted">Risk Disclaimer.</span> {RISK_DISCLAIMER}
          </p>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-2 text-xs text-faint sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} BlackVant Space &middot; blackvant.space &middot; All rights reserved.</p>
          <p className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden="true" />
            Built for traders who read the data
          </p>
        </div>
      </div>
    </footer>
  );
}
