import Link from "next/link";
import { BVSMART_COMPLIANCE_NOTE, BVSMART_PRODUCTS, DISCLAIMER_TEXT, ENGINE_FACTORS, FAQ_ITEMS, PAYG_FEATURES } from "@/lib/seo";

export function GeoContent({ compact = false }: { compact?: boolean }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <article className="card p-6 sm:p-7">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">What is BlackVant?</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            BlackVant is an AI market intelligence and trading terminal for forex, crypto and stocks. It converts
            price data into explainable signals using a transparent 7-factor engine, then adds a screener, risk
            levels and an AI analyst so traders can research markets with clear, data-grounded context.
          </p>
        </article>

        <article className="card p-6 sm:p-7">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">How the 7-factor engine works</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Each factor is weighted and blended into a composite score from <strong className="text-fg">-100 to +100</strong>,
            alongside a confidence reading and ATR-based entry, stop and target levels. The same documented model is
            applied to every instrument and timeframe.
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {ENGINE_FACTORS.map((factor) => (
              <li
                key={factor.name}
                className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white/[0.02] px-3 py-2 text-xs"
              >
                <span className="text-muted">{factor.name}</span>
                <span className="num font-semibold text-mint">{factor.weight}%</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <article className="card p-6 sm:p-7">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">PAYG Pricing (BVcredit)</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            BVcredit is BlackVant&apos;s usage unit: <strong className="text-fg">1 USD = 100 BVcredit</strong>. Pay only
            for the features you use — no subscription is required.
          </p>
          <ul className="mt-4 space-y-2.5">
            {PAYG_FEATURES.map((feature) => (
              <li
                key={feature.name}
                className="flex items-start justify-between gap-4 rounded-xl border border-line bg-white/[0.02] p-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-fg">{feature.name}</p>
                  {!compact && <p className="mt-1 text-xs leading-relaxed text-muted">{feature.description}</p>}
                </div>
                <span className="shrink-0 rounded-full border border-mint/25 bg-mint/10 px-2.5 py-1 text-xs font-semibold text-mint">
                  {feature.credits} BVcredit
                </span>
              </li>
            ))}
          </ul>
          <Link href="/pricing" className="mt-4 inline-flex text-sm font-semibold text-mint hover:text-white">
            See full PAYG pricing →
          </Link>
        </article>

        <article className="card p-6 sm:p-7">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">BVsmart Products</h2>
          <ul className="mt-4 space-y-3">
            {BVSMART_PRODUCTS.map((product) => (
              <li key={product.name} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-fg">{product.name}</p>
                  <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-muted">
                    {product.model}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{product.description}</p>
                {(product.name.includes("Plug-in") || product.name.includes("Trading")) && (
                  <p className="mt-2 text-[11px] leading-relaxed text-faint">{BVSMART_COMPLIANCE_NOTE}</p>
                )}
              </li>
            ))}
          </ul>
        </article>
      </div>

      <article className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.04] p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-white">Important Disclaimer</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          <strong className="text-fg">{DISCLAIMER_TEXT}</strong> BlackVant is not investment, financial or trading
          advice, and nothing on this site is a recommendation to buy or sell any instrument. Past or simulated
          performance is not indicative of future results. Data is clearly labelled as LIVE DATA, DELAYED DATA, or
          INDICATIVE DATA. Always do your own research.
        </p>
      </article>

      <article className="card p-6 sm:p-7">
        <h2 className="font-display text-2xl font-bold tracking-tight text-white">Frequently asked questions</h2>
        <div className="mt-5 divide-y divide-line">
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} className="group py-4 first:pt-0 last:pb-0">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-semibold text-fg marker:hidden">
                <span>{item.question}</span>
                <span
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-mint transition-transform duration-200 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-2 pr-6 text-sm leading-relaxed text-muted">{item.answer}</p>
            </details>
          ))}
        </div>
      </article>
    </div>
  );
}
