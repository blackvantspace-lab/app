import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnalysisView } from "@/components/AnalysisView";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { getInstrument, INSTRUMENTS } from "@/lib/instruments";
import { getAnalysis } from "@/lib/providers";
import { SITE_URL, breadcrumbJsonLd } from "@/lib/seo";
import { SIGNAL_LABELS } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ symbol: string }> }): Promise<Metadata> {
  const { symbol } = await params;
  const inst = getInstrument(symbol);
  if (!inst) return { title: "Instrument not found" };

  const analysis = await getAnalysis(inst.symbol, "1D");
  const signalText = analysis ? ` Current 1D signal: ${SIGNAL_LABELS[analysis.signal]} (${analysis.score > 0 ? "+" : ""}${analysis.score}/100, ${analysis.confidence}% confidence).` : "";
  const title = `${inst.symbol} Price, Chart & AI Signal — ${inst.name}`;
  const description = `Technical analysis for ${inst.name} (${inst.symbol}): price chart, indicators, support and resistance, ATR risk levels and BlackVant's 7-factor signal.${signalText}`;
  return {
    title,
    description,
    keywords: [inst.symbol, inst.name, `${inst.symbol} analysis`, `${inst.symbol} signal`, `${inst.market} analysis`],
    alternates: { canonical: `/markets/${inst.symbol}` },
    openGraph: {
      title: `${inst.symbol} Price, Chart & AI Signal | BlackVant`,
      description,
      url: `${SITE_URL}/markets/${inst.symbol}`,
      siteName: "BlackVant",
      type: "article",
      images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: `BlackVant analysis for ${inst.name} (${inst.symbol})` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${inst.symbol} Price & AI Signal | BlackVant`,
      description,
      images: ["/opengraph-image.png"],
    },
  };
}

export default async function SymbolPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  const inst = getInstrument(symbol);
  if (!inst) notFound();

  const analysis = await getAnalysis(inst.symbol, "1D");
  if (!analysis) notFound();

  const related = INSTRUMENTS.filter((i) => i.market === inst.market && i.symbol !== inst.symbol)
    .slice(0, 6)
    .map((i) => ({ symbol: i.symbol, name: i.name }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: `${inst.symbol} Price, Chart & AI Market Analysis`,
    description: `Technical analysis and 7-factor signal for ${inst.name} (${inst.symbol}) on BlackVant. Signal: ${SIGNAL_LABELS[analysis.signal]}, score ${analysis.score > 0 ? "+" : ""}${analysis.score}/100, confidence ${analysis.confidence}%.`,
    about: { "@type": "Thing", name: inst.name, alternateName: inst.symbol },
    publisher: { "@type": "Organization", name: "BlackVant", url: SITE_URL },
    mainEntityOfPage: `${SITE_URL}/markets/${inst.symbol}`,
  };

  const breadcrumb = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Markets", path: "/markets" },
    { name: inst.symbol, path: `/markets/${inst.symbol}` },
  ]);

  return (
    <div className="relative w-full max-w-full overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[460px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[460px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.08] blur-[120px]" aria-hidden="true" />

      <div className="mx-auto w-full max-w-7xl min-w-0 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Breadcrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Markets", href: "/markets" },
            { name: `${inst.symbol} · ${inst.name}` },
          ]}
        />
        <AnalysisView initial={analysis} related={related} />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
    </div>
  );
}
