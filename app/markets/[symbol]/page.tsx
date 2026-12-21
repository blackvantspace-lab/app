import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnalysisView } from "@/components/AnalysisView";
import { getInstrument, INSTRUMENTS } from "@/lib/instruments";
import { getAnalysis } from "@/lib/providers";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ symbol: string }> }): Promise<Metadata> {
  const { symbol } = await params;
  const inst = getInstrument(symbol);
  if (!inst) return { title: "Instrument not found" };
  const title = `${inst.symbol} Price & AI Signal — ${inst.name}`;
  const description = `Live-style ${inst.market} analysis for ${inst.name} (${inst.symbol}): price chart, technical indicators, BlackVant AI signal, confidence score, support/resistance and risk levels.`;
  return {
    title,
    description,
    alternates: { canonical: `/markets/${inst.symbol}` },
    openGraph: {
      title: `${inst.symbol} | BlackVant`,
      description,
      url: `/markets/${inst.symbol}`,
      type: "article",
    },
    twitter: { card: "summary_large_image", title: `${inst.symbol} | BlackVant`, description },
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
    headline: `${inst.symbol} AI Market Analysis`,
    description: `Technical analysis and AI signal for ${inst.name} (${inst.symbol}) on BlackVant.`,
    about: { "@type": "Thing", name: inst.name, alternateName: inst.symbol },
    publisher: { "@type": "Organization", name: "BlackVant", url: "https://blackvant.space" },
    mainEntityOfPage: `https://blackvant.space/markets/${inst.symbol}`,
  };

  return (
    <div className="relative overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[460px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[460px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.08] blur-[120px]" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <AnalysisView initial={analysis} related={related} />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  );
}
