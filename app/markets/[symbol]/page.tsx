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
  return {
    title: `${inst.symbol} — ${inst.name}`,
    description: `AI technical analysis for ${inst.name} (${inst.symbol}): candlestick chart, indicators, signal score, confidence and risk levels.`,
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

  return (
    <div className="relative overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[460px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[460px] w-[900px] -translate-x-1/2 rounded-full bg-mint/[0.08] blur-[120px]" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <AnalysisView initial={analysis} related={related} />
      </div>
    </div>
  );
}
