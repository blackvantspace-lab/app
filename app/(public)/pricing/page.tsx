import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { GeoContent } from "@/components/GeoContent";
import { IconArrow, IconCheck, IconSparkles } from "@/components/Icons";
import { BVSMART_COMPLIANCE_NOTE, BVSMART_PRODUCTS, FAQ_ITEMS, PAYG_FEATURES, SITE_URL, breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "PAYG Pricing in BVcredit",
  description:
    "Simple pay-as-you-go pricing in BVcredit: 1 USD = 100 BVcredit. AI Analyst 5 BVcredit, Screener Export 10 BVcredit, Save Analysis 2 BVcredit. No subscription.",
  keywords: ["BlackVant pricing", "BVcredit", "PAYG pricing", "AI analyst pricing", "BVsmart Plug-in fee"],
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "PAYG Pricing in BVcredit | BlackVant",
    description:
      "Pay only for what you use: AI Analyst 5 BVcredit, Screener Export 10 BVcredit, Save Analysis 2 BVcredit. 1 USD = 100 BVcredit.",
    url: `${SITE_URL}/pricing`,
    siteName: "BlackVant",
    type: "website",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "BlackVant PAYG pricing in BVcredit" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PAYG Pricing in BVcredit | BlackVant",
    description: "1 USD = 100 BVcredit. Pay only for the features you use, with no subscription required.",
    images: ["/opengraph-image.png"],
  },
};

const pricingJsonLd = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "BlackVant BVsmart Analysis — Live PAYG Credits",
  description:
    "Pay-as-you-go market intelligence in BVcredit. 1 USD = 100 BVcredit; AI Analyst 5 BVcredit, Screener Export 10 BVcredit, Save Analysis 2 BVcredit.",
  brand: { "@type": "Brand", name: "BlackVant" },
  offers: PAYG_FEATURES.map((feature) => ({
    "@type": "Offer",
    name: feature.name,
    description: feature.description,
    price: (feature.credits / 100).toFixed(2),
    priceCurrency: "USD",
    url: `${SITE_URL}/pricing`,
  })),
};

export default function PricingPage() {
  return (
    <div className="relative w-full max-w-full overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[440px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[480px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.10] blur-[130px]" aria-hidden="true" />

      <div className="mx-auto w-full max-w-7xl min-w-0 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Pricing" }]} />

        <header className="max-w-3xl">
          <span className="eyebrow">Pricing</span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Simple PAYG pricing in BVcredit.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            <strong className="text-fg">1 USD = 100 BVcredit.</strong> Pay only for the features you use — no
            subscription required. Top up your Main Wallet with BVcredit and transfer to each BVsmart product wallet as
            needed.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/register" className="btn btn-primary !px-6 !py-3">
              Create free account <IconArrow className="h-4 w-4" />
            </Link>
            <Link href="/ai" className="btn btn-ghost !px-6 !py-3">
              <IconSparkles className="h-4 w-4 text-mint" /> Try AI Analyst
            </Link>
          </div>
        </header>

        <section aria-label="PAYG feature pricing" className="mt-10 grid gap-4 md:grid-cols-3">
          {PAYG_FEATURES.map((feature) => (
            <article key={feature.name} className="card card-hover p-6">
              <p className="label">Pay as you go</p>
              <h2 className="mt-2 font-display text-xl font-semibold text-white">{feature.name}</h2>
              <p className="mt-4 font-display text-3xl font-bold text-mint">
                {feature.credits} <span className="text-base font-medium text-muted">BVcredit</span>
              </p>
              <p className="mt-1 text-xs text-faint">
                ≈ ${(feature.credits / 100).toFixed(2)} USD · 1 USD = 100 BVcredit
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">{feature.description}</p>
            </article>
          ))}
        </section>

        <section aria-label="BVsmart product models" className="mt-6 grid gap-4 md:grid-cols-3">
          {BVSMART_PRODUCTS.map((product) => (
            <article key={product.name} className="card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-white">{product.name}</h2>
                <span className="rounded-full border border-line bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-medium text-muted">
                  {product.model}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{product.description}</p>
              {(product.name.includes("Plug-in") || product.name.includes("Trading")) && (
                <p className="mt-2 text-[11px] leading-relaxed text-faint">{BVSMART_COMPLIANCE_NOTE}</p>
              )}
            </article>
          ))}
        </section>

        <section aria-label="Feature highlights" className="mt-6 card p-6">
          <h2 className="font-display text-xl font-semibold text-white">What every account includes</h2>
          <ul className="mt-4 grid gap-3 text-sm text-muted sm:grid-cols-2">
            {[
              "Free member account with 4 BVcredit wallets",
              "Access to all 22 instruments across forex, crypto and stocks",
              "Transparent 7-factor scores, confidence and ATR-based risk levels",
              "LIVE DATA, DELAYED DATA and INDICATIVE DATA clearly labelled in the interface",
              "No subscription, no hidden platform fee on PAYG usage",
              "Analytical and educational software only — not financial advice",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint/10 text-mint">
                  <IconCheck className="h-3.5 w-3.5" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10">
          <GeoContent />
        </section>

        <section className="mt-10 rounded-3xl border border-mint/20 bg-gradient-to-br from-[#0d1117] via-[#07090b] to-[#030405] px-6 py-10 text-center sm:px-10">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Start with a free BlackVant account.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted">
            Explore the markets, read the 7-factor signals and top up BVcredit only when you are ready.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="btn btn-primary !px-6 !py-3">
              Create account <IconArrow className="h-4 w-4" />
            </Link>
            <Link href="/markets" className="btn btn-ghost !px-6 !py-3">
              Explore markets
            </Link>
          </div>
        </section>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Pricing", path: "/pricing" }])) }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ_ITEMS)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pricingJsonLd) }} />
    </div>
  );
}
