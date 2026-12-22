import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { AiChat } from "@/components/AiChat";
import { IconBolt, IconChart, IconChat, IconShield, IconSparkles } from "@/components/Icons";
import { SITE_URL, breadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "AI Market Analyst",
  description:
    "Ask BlackVant's AI analyst about any forex, crypto or stock instrument. Answers are grounded in engine output: signal, score, confidence, indicators and risk levels.",
  keywords: ["AI market analyst", "AI trading assistant", "technical analysis AI", "forex AI", "crypto AI analyst"],
  alternates: { canonical: "/ai" },
  openGraph: {
    title: "AI Market Analyst — BlackVant",
    description: "Ask about any instrument and get an answer grounded in real indicator data, not guesses.",
    url: `${SITE_URL}/ai`,
    siteName: "BlackVant",
    type: "website",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "BlackVant AI Market Analyst" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Market Analyst — BlackVant",
    description: "Answers grounded in real indicator data for forex, crypto and stocks.",
    images: ["/opengraph-image.png"],
  },
};

const CAPABILITIES = [
  {
    icon: IconSparkles,
    title: "Signal & confidence",
    body: "The verdict on each instrument with its composite score from -100 to +100 and how strongly the seven factors agree.",
  },
  {
    icon: IconChart,
    title: "Indicator details",
    body: "RSI, MACD, EMA stack, Bollinger %B, stochastic, ATR and volume — the same numbers shown on every analysis page.",
  },
  {
    icon: IconBolt,
    title: "Levels & scenarios",
    body: "Support, resistance, pivot plus an illustrative ATR-based entry, stop and two targets for the current bias.",
  },
  {
    icon: IconChat,
    title: "Market-wide questions",
    body: "Ask which markets look strongest or weakest and the analyst scans all 22 instruments across forex, crypto and stocks.",
  },
];

export default function AiPage() {
  return (
    <div className="relative overflow-x-clip">
      <div className="absolute inset-x-0 top-0 -z-10 h-[440px] bg-grid mask-fade-b opacity-60" aria-hidden="true" />
      <div className="absolute left-1/2 top-[-240px] -z-10 h-[480px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-violet/[0.11] blur-[130px]" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "AI Analyst" }]} />
        <div className="max-w-3xl">
          <span className="eyebrow">AI Analyst</span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Ask the market anything.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            A research assistant that never guesses. Every answer is built from the engine&apos;s latest output &mdash; so the
            prices, indicators and conviction levels you see are the ones the model actually computed.
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <AiChat />
          </div>

          <aside className="min-w-0 space-y-4 lg:col-span-4">
            <div className="card p-5 sm:p-6">
              <p className="label">What the analyst can see</p>
              <ul className="mt-4 space-y-4">
                {CAPABILITIES.map((c) => (
                  <li key={c.title} className="flex gap-3">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-white/[0.03] text-mint">
                      <c.icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-fg">{c.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{c.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-5 sm:p-6">
              <p className="label">How it&apos;s powered</p>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                By default the analyst runs on a built-in rules engine that composes answers straight from the signal
                engine &mdash; no external AI service required. Add an <code className="num text-xs text-fg/85">OPENAI_API_KEY</code> to
                route the same grounded context through an OpenAI-compatible model instead.
              </p>
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-white/[0.02] px-3.5 py-3 text-xs leading-relaxed text-faint">
                <IconShield className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                <span>Answers are technical analysis for education, not financial advice. Demo deployment uses simulated data
                unless live providers are connected.</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "AI Analyst", path: "/ai" },
            ]),
          ),
        }}
      />
    </div>
  );
}
