import Link from "next/link";
import { RISK_DISCLAIMER } from "@/lib/seo";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { CopyEmailButton } from "@/components/CopyEmailButton";

const COLUMN_HEADING = "text-[11px] font-semibold uppercase tracking-[0.16em] text-[#94a3b8]";
const FOOTER_LINK =
  "inline-flex min-h-[44px] items-center text-sm text-muted transition-colors hover:text-mint focus-visible:text-mint";

export function Footer() {
  return (
    <footer className="relative mt-24 border-t border-line bg-ink-2/60">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-2 md:gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Brand */}
          <div className="order-1 md:order-1 md:col-span-2 lg:col-span-4">
            <Link href="/" aria-label="BlackVant home" className="inline-flex">
              <BlackVantLogo variant="full" size={96} />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              AI market intelligence for forex, crypto and stocks. BlackVant turns raw price action into clear,
              explainable signals, risk levels and a community of traders who think in probabilities.
            </p>
            <div className="mt-5 flex flex-wrap gap-2" aria-label="Asset classes">
              {["Forex", "Crypto", "Stocks"].map((m) => (
                <span key={m} className="rounded-full border border-line bg-white/[0.03] px-3 py-1 text-xs text-muted">
                  {m}
                </span>
              ))}
            </div>
            <div className="mt-5 rounded-xl border border-line bg-white/[0.02] p-3.5 text-xs leading-relaxed text-muted">
              <p className="font-semibold text-fg">BlackVant — AI Market Intelligence</p>
              <p className="mt-1">Operated by BlackVant Space · blackvant.space</p>
              <p className="mt-1">
                Support:{" "}
                <a href="mailto:support@blackvant.space" className="text-mint transition-colors hover:underline">
                  support@blackvant.space
                </a>
              </p>
              <p className="mt-1">
                <Link href="/about" className="text-mint transition-colors hover:underline">
                  About BlackVant →
                </Link>
              </p>
            </div>
          </div>

          {/* Support */}
          <nav className="order-2 md:order-5 md:col-span-1 lg:order-5 lg:col-span-2" aria-label="Support">
            <p className={COLUMN_HEADING}>SUPPORT</p>
            <ul className="mt-3 text-sm text-muted">
              <li>
                <a href="mailto:support@blackvant.space" className={FOOTER_LINK}>
                  Contact Support
                </a>
              </li>
            </ul>

            <div className="mt-3 w-full min-w-0 rounded-xl border border-line bg-white/[0.02] p-3 lg:p-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Email</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <a
                  href="mailto:support@blackvant.space"
                  className="whitespace-nowrap text-[11px] font-medium text-fg transition-colors hover:text-mint focus-visible:text-mint sm:text-xs lg:text-[9px] xl:text-[10px]"
                >
                  support@blackvant.space
                </a>
                <CopyEmailButton email="support@blackvant.space" />
              </div>
            </div>

            <ul className="mt-1 text-sm text-muted">
              <li>
                <a href="#risk-disclaimer" className={FOOTER_LINK}>
                  Risk Disclaimer
                </a>
              </li>
            </ul>
          </nav>

          {/* Platform */}
          <nav className="order-3 md:order-2 md:col-span-1 lg:order-2 lg:col-span-2" aria-label="Platform">
            <p className={COLUMN_HEADING}>PLATFORM</p>
            <ul className="mt-3 text-sm text-muted">
              <li><Link href="/markets" className={FOOTER_LINK}>Markets</Link></li>
              <li><Link href="/screener" className={FOOTER_LINK}>Screener</Link></li>
              <li><Link href="/ai" className={FOOTER_LINK}>AI Analyst</Link></li>
              <li><Link href="/terminal" className={FOOTER_LINK}>Terminal</Link></li>
              <li><Link href="/pricing" className={FOOTER_LINK}>Pricing</Link></li>
              <li><Link href="/community" className={FOOTER_LINK}>Community</Link></li>
              <li><Link href="/about" className={FOOTER_LINK}>About</Link></li>
              <li><Link href="/register" className={FOOTER_LINK}>Create account</Link></li>
            </ul>
          </nav>

          {/* Markets */}
          <nav className="order-4 md:order-3 md:col-span-1 lg:order-3 lg:col-span-2" aria-label="Market categories">
            <p className={COLUMN_HEADING}>MARKETS</p>
            <ul className="mt-3 text-sm text-muted">
              <li><Link href="/markets?market=forex" className={FOOTER_LINK}>Forex</Link></li>
              <li><Link href="/markets?market=crypto" className={FOOTER_LINK}>Crypto</Link></li>
              <li><Link href="/markets?market=stocks" className={FOOTER_LINK}>Stocks</Link></li>
              <li><Link href="/screener" className={FOOTER_LINK}>Signal screener</Link></li>
            </ul>
          </nav>

          {/* Developers */}
          <div className="order-5 md:order-4 md:col-span-1 lg:order-4 lg:col-span-2">
            <p className={COLUMN_HEADING}>DEVELOPERS</p>
            <ul className="mt-3 space-y-2.5 text-sm text-muted">
              <li><code className="num break-all text-xs text-fg/80">GET /api/market</code></li>
              <li><code className="num break-all text-xs text-fg/80">GET /api/analyze?symbol=BTCUSD</code></li>
              <li><code className="num break-all text-xs text-fg/80">POST /api/ai</code></li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-faint">
              Private integration endpoints; not indexed for search.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-faint">
              Real-time, delayed, and simulated market feeds routed by the BlackVant engine.
            </p>
          </div>

        </div>

        <div id="risk-disclaimer" className="mt-12 scroll-mt-24 rounded-2xl border border-line bg-white/[0.02] p-5">
          <p className="text-xs leading-relaxed text-faint">
            <span className="font-semibold text-muted">Risk Disclaimer.</span> {RISK_DISCLAIMER}
          </p>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 text-xs text-faint sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} BlackVant &middot; blackvant.space &middot; All rights reserved.</p>
          <p className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden="true" />
            Built for traders who read the data
          </p>
        </div>
      </div>
    </footer>
  );
}
