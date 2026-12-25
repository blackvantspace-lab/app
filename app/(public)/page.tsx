import type { Metadata } from "next";
import Link from "next/link";
import { GeoContent } from "@/components/GeoContent";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { HeroDashboard } from "@/components/HeroDashboard";
import { MotionReveal } from "@/components/MotionReveal";
import {
  IconArrow,
  IconBolt,
  IconChart,
  IconChat,
  IconCheck,
  IconFilter,
  IconLayers,
  IconShield,
  IconSparkles,
  IconUsers,
} from "@/components/Icons";
import { MarketPreview } from "@/components/MarketPreview";
import { SignalBadge } from "@/components/SignalBadge";
import { formatPct, formatPrice, SIGNAL_LABELS } from "@/lib/format";
import { getAllAnalyses, getMarketRows } from "@/lib/providers";
import type { Quote } from "@/lib/types";
import { MagneticButton, ScrollReveal, SpotlightCard, TiltCard } from "@/components/ui/motion";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, FAQ_ITEMS, SITE_URL, faqJsonLd } from "@/lib/seo";
import { btcCommunityExample } from "@/lib/community-examples";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: DEFAULT_TITLE },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "BlackVant",
    "AI market intelligence",
    "AI trading terminal",
    "forex analysis",
    "crypto analysis",
    "stock analysis",
    "7-factor engine",
    "BVcredit",
    "BVsmart Analysis",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: SITE_URL,
    siteName: "BlackVant",
    type: "website",
    locale: "en_US",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "BlackVant — AI market intelligence and trading terminal" }],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: "Explainable AI signals, a 7-factor engine, screener and AI analyst for forex, crypto and stocks.",
    images: ["/opengraph-image.png"],
  },
};

const FACTORS = [
  { name: "Trend · EMA stack", weight: 27 },
  { name: "MACD momentum", weight: 20 },
  { name: "RSI pressure", weight: 16 },
  { name: "Price structure", weight: 12 },
  { name: "Stochastic", weight: 11 },
  { name: "Bollinger bands", weight: 8 },
  { name: "Volume confirmation", weight: 6 },
];

const STATS = [
  { value: "51", label: "Instruments tracked" },
  { value: "3", label: "Asset classes — FX, crypto, equities" },
  { value: "11", label: "Indicators computed per asset" },
  { value: "7", label: "Weighted factors in every score" },
];

const STEPS = [
  {
    n: "01",
    title: "Pick a market",
    body: "Scan forex majors and gold, leading crypto pairs, or US equities and SPY from one watchlist with streaming prices.",
  },
  {
    n: "02",
    title: "The engine does the math",
    body: "Eleven indicators across seven weighted factors are computed on every instrument and timeframe — trend, momentum, volatility and volume.",
  },
  {
    n: "03",
    title: "Read the signal, not the noise",
    body: "You get a plain-English verdict with a score, confidence, the reasons behind it, and illustrative entry, stop and target levels.",
  },
];

const SAMPLE_POSTS = [
  {
    initials: "AR",
    color: "from-[#00e5cc]/30 to-[#10b981]/10 text-mint",
    author: "Aina_R",
    role: "Swing trader",
    symbol: "EURUSD",
    sentiment: "Bullish",
    time: "12m ago",
    likes: 24,
    body: "EURUSD finally reclaimed the EMA50 on the 4H and held the retest. Watching the weekly close before sizing up — 1.0950 is the next level I care about.",
  },
  {
    initials: "QK",
    color: "from-[#8b7bff]/30 to-[#8b7bff]/5 text-violet",
    author: "quantumkai",
    role: "Quant analyst",
    symbol: "BTCUSD",
    sentiment: "Neutral",
    time: "41m ago",
    likes: 58,
    body: "BTCUSD is trading around the EMA50 on the 1D. I'm waiting for a confirmed close before choosing a direction. Illustrative example only.",
  },
  {
    initials: "TZ",
    color: "from-[#e2c07d]/30 to-[#e2c07d]/5 text-amber",
    author: "TradeWithZara",
    role: "Day trader",
    symbol: "NVDA",
    sentiment: "Neutral",
    time: "1h ago",
    likes: 31,
    body: "NVDA is coiled between support and resistance after a big run. Waiting for a clean break with volume before chasing — sometimes the best trade is patience.",
  },
];

export default async function HomePage() {
  const [rows, analyses] = await Promise.all([getMarketRows(), getAllAnalyses("1D")]);
  const btc = analyses.find((a) => a.symbol === "BTCUSD") ?? analyses[0];
  const btcRow = rows.find((r) => r.quote.symbol === btc.symbol) ?? rows[0];
  const heroQuotes = [btcRow.quote.symbol, "ETHUSD", "SOLUSD", "NVDA"]
    .map((s) => rows.find((r) => r.quote.symbol === s)?.quote)
    .filter((q): q is Quote => Boolean(q));

  const featured = {
    symbol: btc.symbol,
    name: btc.name,
    market: btc.market,
    decimals: btc.decimals,
    prefix: btc.prefix,
    brief: btc.brief,
    plan: btc.plan,
    levels: btc.levels,
    score: btc.score,
    signal: btc.signal,
    confidence: btc.confidence,
  };
  const btcExample = btcCommunityExample(btc.signal, btc.score);
  const communityPosts = SAMPLE_POSTS.map((post) =>
    post.author === "quantumkai"
      ? {
          ...post,
          sentiment:
            btcExample.sentiment === "bullish"
              ? "Bullish"
              : btcExample.sentiment === "bearish"
                ? "Bearish"
                : "Neutral",
          body: btcExample.body,
        }
      : post,
  );

  return (
    <>
      {/* ============================== HERO ============================== */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-70" aria-hidden="true" />
        <div
          className="absolute left-1/2 top-[-260px] -z-10 h-[640px] w-[min(1100px,100vw)] -translate-x-1/2 rounded-full bg-mint/[0.12] blur-[140px]"
          aria-hidden="true"
        />
        <div className="mx-auto grid w-full max-w-7xl min-w-0 items-center gap-14 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="min-w-0 animate-fade-up lg:col-span-6">
            <MotionReveal>
              <span className="inline-flex items-center gap-2 rounded-full border border-mint/25 bg-mint/[0.07] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.16em] text-mint uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-mint animate-pulse-dot" />
              AI fintech terminal · Forex · Crypto · Stocks
            </span>

            <h1 className="mt-6 font-display text-[2.6rem] leading-[1.05] font-bold tracking-[-0.03em] text-white sm:text-6xl lg:text-[3.6rem]">
              Trade with an AI that <span className="text-gradient">shows its work.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              BlackVant turns forex, crypto and stock price action into explainable signals — a composite score, a
              confidence level, the factors behind it and risk levels you can actually understand. No black box.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <MagneticButton>
                <Link href="/terminal" className="btn btn-primary !px-6 !py-3.5 !text-[15px]">
                  Open Terminal →
                </Link>
              </MagneticButton>
              <Link href="/register" className="btn btn-ghost !px-6 !py-3.5 !text-[15px]">
                Create free account
              </Link>
            </div>

            <p className="mt-6 max-w-xl text-sm leading-relaxed text-mint/90">
              Start instantly in the public workspace. Sign in to unlock BVcredit wallets (1 USD = 100 BVcredit), saved
              layouts, watchlists, and BVsmart Analysis.
            </p>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              {["Instant public access", "BVcredit wallets & saved layouts", "API-ready for live feeds"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <IconCheck className="h-4 w-4 text-mint" />
                  {item}
                </li>
              ))}
            </ul>
            </MotionReveal>
          </div>

          <ScrollReveal className="min-w-0 animate-fade-up lg:col-span-6" delay={120}>
            <TiltCard max={4}>
              <HeroDashboard quotes={heroQuotes} featured={featured} spark={btcRow.spark} />
            </TiltCard>
          </ScrollReveal>
        </div>

        {/* stats strip */}
        <div className="border-y border-line bg-ink-2/60">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-3 px-4 py-6 sm:px-6 lg:grid-cols-4 lg:px-8">
            {STATS.map((s, i) => (
              <ScrollReveal key={s.label} delay={i * 70}>
                <SpotlightCard className="card h-full px-5 py-6 sm:px-6">
                  <p className="num font-display text-3xl font-bold text-white sm:text-4xl">{s.value}</p>
                  <p className="mt-1.5 max-w-[220px] text-xs leading-relaxed text-muted sm:text-sm">{s.label}</p>
                </SpotlightCard>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ============================== FEATURES ============================== */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="max-w-2xl">
          <span className="eyebrow">The platform</span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
            Everything you need to read the market — in one terminal.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Four tools that work together: a transparent signal engine, a multi-market screener, an AI analyst you
            can question, and a community that trades ideas in the open.
          </p>
        </div>

        <div className="mt-12 grid w-full min-w-0 gap-4 md:grid-cols-6">
          {/* AI signal engine */}
          <article className="card card-hover relative overflow-hidden p-6 md:col-span-4 sm:p-8">
            <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-mint/10 blur-3xl" aria-hidden="true" />
            <span className="inline-grid h-11 w-11 place-items-center rounded-xl border border-mint/20 bg-mint/[0.08] text-mint">
              <IconSparkles className="h-5 w-5" />
            </span>
            <h3 className="mt-5 font-display text-xl font-semibold text-white sm:text-2xl">A signal engine that shows its work</h3>
            <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-muted">
              Seven factors are scored between −1 and +1 and blended into a composite score from −100 to +100. Each
              asset gets a signal, a confidence reading and a plain-English reason for every factor.
            </p>
            <div className="mt-6 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              {FACTORS.map((f) => (
                <div key={f.name} className="flex items-center gap-3">
                  <span className="w-[132px] shrink-0 text-xs text-muted sm:w-[150px]">{f.name}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-mint-2 to-mint"
                      style={{ width: `${(f.weight / 27) * 100}%` }}
                    />
                  </span>
                  <span className="num w-8 shrink-0 text-right text-[11px] text-faint">{f.weight}%</span>
                </div>
              ))}
            </div>
            <Link href="/screener" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-mint transition-colors hover:text-white">
              See every signal in the screener <IconArrow className="h-3.5 w-3.5" />
            </Link>
          </article>

          {/* Indicators */}
          <article className="card card-hover p-6 sm:p-8 md:col-span-2">
            <span className="inline-grid h-11 w-11 place-items-center rounded-xl border border-line bg-white/[0.03] text-mint">
              <IconChart className="h-5 w-5" />
            </span>
            <h3 className="mt-5 font-display text-xl font-semibold text-white">11 indicators, zero guesswork</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              The classics, computed on closed candles and cross-checked against each other on every asset and timeframe.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {["RSI (14)", "MACD", "MACD histogram", "EMA 20", "EMA 50", "EMA 200", "Stochastic", "Bollinger %B", "ATR (14)", "Volume (20-bar avg)", "20-bar structure"].map((chip) => (
                <span key={chip} className="rounded-lg border border-line bg-white/[0.025] px-2.5 py-1 text-[11px] text-fg/85">
                  {chip}
                </span>
              ))}
            </div>
          </article>

          {/* Markets */}
          <article className="card card-hover p-6 sm:p-8 md:col-span-2">
            <span className="inline-grid h-11 w-11 place-items-center rounded-xl border border-line bg-white/[0.03] text-mint">
              <IconLayers className="h-5 w-5" />
            </span>
            <h3 className="mt-5 font-display text-xl font-semibold text-white">Three markets, one lens</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              The same engine scores every asset class so you can compare opportunities across the board.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm">
              {[
                { label: "Forex", meta: "7 majors, crosses & gold", href: "/markets?market=forex" },
                { label: "Crypto", meta: "7 large-cap coins", href: "/markets?market=crypto" },
                { label: "Stocks", meta: "7 megacaps & SPY", href: "/markets?market=stocks" },
              ].map((m) => (
                <li key={m.label}>
                  <Link href={m.href} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3 py-2.5 transition-colors hover:border-mint/30 hover:bg-white/[0.04]">
                    <span className="font-medium text-fg">{m.label}</span>
                    <span className="text-xs text-faint">{m.meta}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </article>

          {/* Screener */}
          <article className="card card-hover p-6 sm:p-8 md:col-span-2">
            <span className="inline-grid h-11 w-11 place-items-center rounded-xl border border-line bg-white/[0.03] text-mint">
              <IconFilter className="h-5 w-5" />
            </span>
            <h3 className="mt-5 font-display text-xl font-semibold text-white">Screener that cuts the noise</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Sort all 51 instruments by conviction, filter by market or signal, and jump straight into the chart that matters.
            </p>
            <div className="mt-5 flex flex-wrap gap-1.5">
              <SignalBadge signal="STRONG_BUY" />
              <SignalBadge signal="BUY" />
              <SignalBadge signal="NEUTRAL" />
              <SignalBadge signal="SELL" />
              <SignalBadge signal="STRONG_SELL" />
            </div>
            <Link href="/screener" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-mint transition-colors hover:text-white">
              Open the screener <IconArrow className="h-3.5 w-3.5" />
            </Link>
          </article>

          {/* AI Analyst */}
          <article className="card card-hover p-6 sm:p-8 md:col-span-2">
            <span className="inline-grid h-11 w-11 place-items-center rounded-xl border border-line bg-white/[0.03] text-mint">
              <IconChat className="h-5 w-5" />
            </span>
            <h3 className="mt-5 font-display text-xl font-semibold text-white">Ask in plain English</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              “Compare EURUSD and GBPUSD.” The AI analyst answers using fresh engine output as its source of truth — never made-up numbers.
            </p>
            <div className="mt-5 rounded-xl border border-line bg-ink/60 px-3.5 py-3 text-xs text-muted">
              <span className="text-faint">You:</span> Is Bitcoin breaking out?
              <span className="mt-1.5 block text-faint">BlackVant AI:</span>
              <span className="text-fg/90">
                {btc.symbol} reads {SIGNAL_LABELS[btc.signal]} at {btc.confidence}% confidence — RSI {btc.indicators.rsi.toFixed(0)}…
              </span>
            </div>
            <Link href="/ai" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-mint transition-colors hover:text-white">
              Talk to the analyst <IconArrow className="h-3.5 w-3.5" />
            </Link>
          </article>
        </div>
      </section>

      {/* ============================== HOW IT WORKS ============================== */}
      <section className="relative border-y border-line bg-ink-2/50">
        <div className="absolute inset-0 -z-10 bg-grid opacity-40" aria-hidden="true" />
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <span className="eyebrow">How it works</span>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
                From raw candles to a decision in three steps.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              No indicators to configure, no spreadsheets. The methodology is fixed, documented and identical for every instrument.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <ScrollReveal key={s.n} delay={i * 90}>
                <SpotlightCard className="card relative h-full p-6 sm:p-7">
                  <div className="flex items-center justify-between">
                    <span className="num font-display text-4xl font-bold text-mint/25">{s.n}</span>
                    <span className="inline-grid h-9 w-9 place-items-center rounded-lg border border-line bg-white/[0.03] text-mint">
                      {i === 0 ? <IconLayers className="h-4 w-4" /> : i === 1 ? <IconBolt className="h-4 w-4" /> : <IconShield className="h-4 w-4" />}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
                </SpotlightCard>
              </ScrollReveal>
            ))}
          </div>

          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-faint">
            <IconShield className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
            Signals are technical and algorithmic, generated from price data. They are illustrative, can be wrong, and are
            not financial advice.
          </p>
        </div>
      </section>

      {/* ============================== MARKETS PREVIEW ============================== */}
      <section id="markets-preview" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="eyebrow">Live watchlist</span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
              Every market that moves. One screen.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Streaming prices, trend sparklines and the engine&apos;s verdict side by side. Click any instrument for the full
              breakdown.
            </p>
          </div>
          <Link href="/markets" className="btn btn-ghost shrink-0">
            Open all markets <IconArrow className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-10">
          <MarketPreview rows={rows} limit={7} />
        </div>
      </section>

      {/* ============================== AI ANALYST ============================== */}
      <section id="ai-analyst" className="relative scroll-mt-24 overflow-hidden border-y border-line bg-ink-2/50">
        <div className="absolute right-[-200px] top-[-120px] -z-10 h-[480px] w-[min(480px,100vw)] rounded-full bg-violet/10 blur-[120px]" aria-hidden="true" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-2 lg:px-8">
          <div>
            <span className="eyebrow">AI Analyst</span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
              Ask anything. Get answers grounded in the data.
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted">
              The AI Analyst reads the engine&apos;s latest output before it answers. Ask for a single ticker, compare two
              markets, or find the strongest signals across crypto, forex or stocks.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-muted">
              {[
                "Answers quote the exact signal, score and confidence — not vibes.",
                "Explains which factors agree and where the risks sit.",
                "Powered by the deterministic 7-factor engine, with BVsmart AI conversational answers for members.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint/10 text-mint">
                    <IconCheck className="h-3.5 w-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/ai" className="btn btn-primary mt-8">
              <IconSparkles className="h-4 w-4" />
              Open AI Analyst
            </Link>
          </div>

          <div className="card overflow-hidden !rounded-2xl">
            <div className="flex items-center gap-2.5 border-b border-line bg-white/[0.02] px-5 py-3.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-[#34d399] to-[#10b981] text-ink">
                <IconSparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">BlackVant AI Analyst</p>
                <p className="text-[11px] text-faint">Grounded in engine output · 1D timeframe</p>
              </div>
              <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-mint" /> AI Ready
              </span>
            </div>
            <div className="space-y-4 p-5 sm:p-6">
              <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-mint px-4 py-2.5 text-sm font-medium text-ink">
                What&apos;s the setup on {btc.name} right now?
              </div>
              <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-line bg-white/[0.025] p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-white">{btc.symbol}</span>
                  <SignalBadge signal={btc.signal} />
                  <span className="num text-xs text-muted">
                    {btcRow.quote.price > 0 ? formatPrice(btcRow.quote.price, btcRow.quote.decimals, btcRow.quote.prefix) : ""} · {formatPct(btcRow.quote.changePct)}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-fg/85">
                  The engine reads <span className="font-semibold text-white">{SIGNAL_LABELS[btc.signal]}</span> on the 1D
                  timeframe with a composite score of{" "}
                  <span className="num font-semibold text-mint">
                    {btc.score > 0 ? "+" : ""}
                    {btc.score}/100
                  </span>{" "}
                  and {btc.confidence}% confidence.
                </p>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
                  <li className="flex gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-mint" />
                    <span>
                      <span className="font-medium text-fg">Trend:</span> {btc.reasons[0].detail}
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-mint" />
                    <span>
                      <span className="font-medium text-fg">Momentum:</span> {btc.reasons[2].detail}
                    </span>
                  </li>
                </ul>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-line bg-ink/60 px-3 py-2">
                    <p className="text-[10px] tracking-wider text-faint uppercase">Support</p>
                    <p className="num mt-0.5 text-sm font-semibold text-fg">{formatPrice(btc.levels.support, btc.decimals, btc.prefix)}</p>
                  </div>
                  <div className="rounded-lg border border-line bg-ink/60 px-3 py-2">
                    <p className="text-[10px] tracking-wider text-faint uppercase">Resistance</p>
                    <p className="num mt-0.5 text-sm font-semibold text-fg">{formatPrice(btc.levels.resistance, btc.decimals, btc.prefix)}</p>
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-faint">Technical analysis for illustration only · not financial advice.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================== COMMUNITY ============================== */}
      <section id="community" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <div className="space-y-4">
              {communityPosts.map((p, i) => (
                <article
                  key={p.author}
                  className={`card p-5 ${i === 1 ? "lg:ml-10" : i === 2 ? "lg:ml-4" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-gradient-to-br text-xs font-bold ${p.color}`}>
                      {p.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-semibold text-white">
                        {p.author}
                        <span className="font-normal text-faint">· {p.time}</span>
                      </p>
                      <p className="text-[11px] text-faint">
                        {p.role} · <span className="font-medium text-bronze-2">Illustrative example — not live sentiment</span>
                      </p>
                    </div>
                    <span className="ml-auto shrink-0 rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold text-fg/85">
                      ${p.symbol}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{p.body}</p>
                  <div className="mt-3.5 flex items-center gap-3 text-[11px] text-faint">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${p.sentiment === "Bullish" ? "bg-mint/10 text-mint" : p.sentiment === "Bearish" ? "bg-bear/10 text-bear" : "bg-white/5 text-muted"}`}>
                      {p.sentiment}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                        <path d="M8 13.5S2 10 2 5.8A3.1 3.1 0 0 1 8 4.2a3.1 3.1 0 0 1 6 1.6C14 10 8 13.5 8 13.5z" />
                      </svg>
                      {p.likes}
                    </span>
                    <span className="ml-auto">Reply</span>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="order-1 lg:order-2">
            <span className="eyebrow">Community</span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
              A community that argues with data, not opinions.
            </h2>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted">
              Share setups, tag a ticker with your bias, and see what other traders are watching. The feed is built for
              short, useful posts — theses, levels and lessons — not hype.
            </p>
            <ul className="mt-6 grid gap-3 text-sm text-muted sm:grid-cols-2">
              {["Post setups with a ticker tag and sentiment", "Filter the feed by market or ticker", "Like and discuss ideas in context", "Local preview storage in your browser"].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-mint/10 text-mint">
                    <IconCheck className="h-3.5 w-3.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/community" className="btn btn-primary mt-8">
              <IconUsers className="h-4 w-4" />
              Join the community
            </Link>
          </div>
        </div>
      </section>

      {/* ============================== GEO / FAQ ============================== */}
      <section
        id="blackvant-facts"
        aria-label="BlackVant facts, PAYG pricing and FAQ"
        className="relative border-y border-line bg-ink-2/40"
      >
        <div className="absolute inset-0 -z-10 bg-grid opacity-30" aria-hidden="true" />
        <div className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-2xl">
            <span className="eyebrow">BlackVant facts</span>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Quick, direct answers about the engine, PAYG pricing in BVcredit, BVsmart products and how to use
              BlackVant responsibly.
            </p>
          </div>
          <div className="mt-10">
            <GeoContent />
          </div>
        </div>
      </section>

      {/* ============================== FINAL CTA ============================== */}
      <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-mint/20 bg-gradient-to-br from-[#0d1117] via-[#07090b] to-[#030405] px-6 py-14 text-center sm:px-12 sm:py-20">
          <div className="absolute inset-0 bg-grid opacity-50" aria-hidden="true" />
          <div className="absolute left-1/2 top-0 h-64 w-[min(600px,100vw)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint/[0.18] blur-[100px]" aria-hidden="true" />
          <div className="relative mx-auto max-w-2xl">
            <div className="mb-6 flex justify-center">
              <BlackVantLogo variant="horizontal" />
            </div>
            <span className="eyebrow">Start exploring</span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
              Your next trade deserves a <span className="text-gradient">second opinion.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted">
              Open the terminal, check the engine&apos;s read on any market, and ask the AI analyst why. It takes about a
              minute to see the difference.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <MagneticButton>
                <Link href="/register" className="btn btn-primary !px-7 !py-3.5 !text-[15px]">
                  Create free account <IconArrow className="h-4 w-4" />
                </Link>
              </MagneticButton>
              <Link href="/pricing" className="btn btn-ghost !px-7 !py-3.5 !text-[15px]">
                View PAYG pricing
              </Link>
            </div>
          </div>
        </div>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQ_ITEMS)) }}
      />
    </>
  );
}

