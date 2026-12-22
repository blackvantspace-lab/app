import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SignalBadge } from "@/components/SignalBadge";
import { formatPct, formatPrice, formatUpdatedTime, SIGNAL_LABELS } from "@/lib/format";
import { getAllAnalyses } from "@/lib/providers";
import { DISCLAIMER_TEXT, MARKET_DATA_DISCLAIMER } from "@/lib/seo";
import { DataModeBadge } from "@/components/DataModeBadge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trading Terminal",
  description:
    "BlackVant Terminal: monitor 22 forex, crypto and stock instruments with explainable 7-factor signals, confidence scores and risk levels.",
  alternates: { canonical: "/terminal" },
  openGraph: {
    title: "Trading Terminal | BlackVant",
    description: "A focused market terminal with 7-factor signals, confidence scores and instrument analysis.",
    url: "https://www.blackvant.space/terminal",
    siteName: "BlackVant",
    type: "website",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "BlackVant Trading Terminal" }],
  },
};

export default async function TerminalPage() {
  const analyses = await getAllAnalyses("1D");
  const ranked = [...analyses].sort((a, b) => Math.abs(b.score) - Math.abs(a.score)).slice(0, 8);

  return (
    <div className="relative w-full max-w-full overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[440px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[480px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-[#00E5CC]/[0.08] blur-[130px]" aria-hidden="true" />

      <div className="mx-auto w-full max-w-7xl min-w-0 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Terminal" }]} />

        <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Terminal Workspace</p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              BlackVant Terminal Workspace
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
              Monitor the full BlackVant universe with explainable 7-factor signals, confidence scores and ATR-based
              risk levels. Open any instrument for the full chart, indicators and AI Analyst.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/markets/BTCUSD" className="btn btn-primary !px-6 !py-3">
              Open BTCUSD chart
            </Link>
            <Link href="/markets" className="btn btn-ghost !px-6 !py-3">
              All markets
            </Link>
          </div>
        </header>

        <section aria-label="Top signals" className="mt-10 grid w-full min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {ranked.map((a) => (
            <Link key={a.symbol} href={`/markets/${a.symbol}`} className="card card-hover block w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-bold text-white">{a.symbol}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">{a.name}</p>
                </div>
                <SignalBadge signal={a.signal} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <DataModeBadge mode={a.dataMode} compact />
                <span className="text-[10px] font-medium text-faint">Updated {formatUpdatedTime(a.generatedAt)}</span>
              </div>
              <p className="num mt-4 text-xl font-semibold text-white">
                {formatPrice(a.price, a.decimals, a.prefix)}
                <span className={`ml-2 text-xs ${a.changePct >= 0 ? "text-mint" : "text-bear"}`}>
                  {formatPct(a.changePct)}
                </span>
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {SIGNAL_LABELS[a.signal]} · score {a.score > 0 ? "+" : ""}
                {a.score}/100 · {a.confidence}% confidence
              </p>
            </Link>
          ))}
        </section>

        <p className="mt-6 text-xs leading-relaxed text-faint">
          {MARKET_DATA_DISCLAIMER} {DISCLAIMER_TEXT}
        </p>
      </div>
    </div>
  );
}
