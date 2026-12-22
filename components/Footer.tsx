import Link from "next/link";
import { DISCLAIMER_TEXT } from "@/lib/seo";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { CopyEmailButton } from "@/components/CopyEmailButton";

export function Footer() {
  return (
    <footer className="relative mt-24 border-t border-line bg-ink-2/60">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-12">
          <div className="sm:col-span-2 md:col-span-4">
            <Link href="/" aria-label="BlackVant home" className="inline-flex">
              <BlackVantLogo variant="full" size={148} className="h-auto" />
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
          </div>

          <nav className="md:col-span-2" aria-label="Platform">
            <p className="label">Platform</p>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li><Link href="/markets" className="transition-colors hover:text-mint">Markets</Link></li>
              <li><Link href="/screener" className="transition-colors hover:text-mint">Screener</Link></li>
              <li><Link href="/ai" className="transition-colors hover:text-mint">AI Analyst</Link></li>
              <li><Link href="/terminal" className="transition-colors hover:text-mint">Terminal</Link></li>
              <li><Link href="/pricing" className="transition-colors hover:text-mint">Pricing</Link></li>
              <li><Link href="/community" className="transition-colors hover:text-mint">Community</Link></li>
              <li><Link href="/register" className="transition-colors hover:text-mint">Create account</Link></li>
            </ul>
          </nav>

          <nav className="md:col-span-2" aria-label="Market categories">
            <p className="label">Markets</p>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li><Link href="/markets?market=forex" className="transition-colors hover:text-mint">Forex</Link></li>
              <li><Link href="/markets?market=crypto" className="transition-colors hover:text-mint">Crypto</Link></li>
              <li><Link href="/markets?market=stocks" className="transition-colors hover:text-mint">Stocks</Link></li>
              <li><Link href="/screener" className="transition-colors hover:text-mint">Signal screener</Link></li>
            </ul>
          </nav>

          <div className="md:col-span-2">
            <p className="label">Developers</p>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li><code className="num break-all text-xs text-fg/80">GET /api/market</code></li>
              <li><code className="num break-all text-xs text-fg/80">GET /api/analyze?symbol=BTCUSD</code></li>
              <li><code className="num break-all text-xs text-fg/80">POST /api/ai</code></li>
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-faint">
              Swap demo data for live feeds with env keys &mdash; see the README.
            </p>
          </div>

          <nav className="md:col-span-2" aria-label="Support">
            <p className="label">Support</p>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <a href="mailto:support@blackvant.space" className="transition-colors hover:text-mint focus-visible:text-mint">
                  Contact Support
                </a>
              </li>
              <li>
                <a href="#risk-disclaimer" className="transition-colors hover:text-mint focus-visible:text-mint">
                  Risk Disclaimer
                </a>
              </li>
            </ul>
            <div className="mt-4 rounded-xl border border-line bg-white/[0.02] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Email</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <a
                  href="mailto:support@blackvant.space"
                  className="break-all text-sm font-medium text-fg transition-colors hover:text-mint focus-visible:text-mint"
                >
                  support@blackvant.space
                </a>
                <CopyEmailButton email="support@blackvant.space" />
              </div>
            </div>
          </nav>
        </div>

        <div id="risk-disclaimer" className="mt-12 scroll-mt-24 rounded-2xl border border-line bg-white/[0.02] p-5">
          <p className="text-xs leading-relaxed text-faint">
            <span className="font-semibold text-muted">Risk disclaimer.</span> {DISCLAIMER_TEXT}{" "}
            BlackVant provides technical and algorithmic market analysis for information and education only. Nothing
            on this site is investment, financial, tax or legal advice, or a solicitation to buy or sell any
            instrument. Markets involve substantial risk of loss; past or simulated performance is not indicative of
            future results. Signals are generated from price data by a rules-based engine and may be wrong. Always do
            your own research and consider seeking advice from a licensed professional.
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
