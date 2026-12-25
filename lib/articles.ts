/**
 * Public articles & market analysis for BlackVant.
 *
 * These are server-side rendered at /articles and /articles/[slug].
 * Each article carries complete SEO metadata and semantic HTML-friendly
 * content blocks so search engines and AI crawlers can read them.
 */

export interface ArticleAuthor {
  name: string;
  role: string;
}

export interface ArticleBlock {
  type: "heading" | "paragraph" | "list" | "blockquote" | "image";
  level?: 2 | 3;
  text?: string;
  items?: string[];
  ordered?: boolean;
  src?: string;
  alt?: string;
  caption?: string;
  cite?: string;
}

export interface Article {
  /** URL-friendly unique identifier, e.g. "reading-the-7-factor-engine". */
  slug: string;
  title: string;
  /** Meta description (<= ~155 chars). */
  description: string;
  category: "Market Analysis" | "Education" | "Product";
  tags: string[];
  author: ArticleAuthor;
  publishedAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  readingTime: string;
  coverImage?: string;
  /** Canonical path (without host). */
  canonicalPath: string;
  content: ArticleBlock[];
}

const AUTHOR = {
  name: "BlackVant Research",
  role: "Market Intelligence Team",
} as const;

export const ARTICLES: Article[] = [
  {
    slug: "reading-the-7-factor-signal-engine",
    title: "Reading BlackVant's 7-Factor Signal Engine",
    description:
      "How BlackVant turns price data into an explainable trading signal — trend, MACD, RSI, structure, stochastic, Bollinger and volume — weighted into a -100 to +100 score.",
    category: "Education",
    tags: ["7-factor engine", "technical analysis", "signals", "education"],
    author: AUTHOR,
    publishedAt: "2026-11-10T08:00:00Z",
    updatedAt: "2026-12-20T10:00:00Z",
    readingTime: "6 min read",
    canonicalPath: "/articles/reading-the-7-factor-signal-engine",
    content: [
      {
        type: "heading",
        level: 2,
        text: "A transparent signal, not a black box",
      },
      {
        type: "paragraph",
        text:
          "Most trading tools show you a buy or sell button without explaining why. BlackVant does the opposite: every instrument is scored by a fixed, documented seven-factor engine, and every factor contributes a visible reason to the final verdict. There is no hidden model deciding for you.",
      },
      {
        type: "heading",
        level: 2,
        text: "The seven weighted factors",
      },
      {
        type: "paragraph",
        text:
          "Each factor is scored from −1 to +1 on closed candles, then multiplied by its weight. The weighted sum becomes a composite score from −100 to +100, which maps to a signal from Strong Sell to Strong Buy.",
      },
      {
        type: "list",
        ordered: false,
        items: [
          "Trend — EMA stack and price vs EMA50 (27%)",
          "MACD momentum (20%)",
          "RSI pressure (16%)",
          "Price structure — 20-bar breakout / breakdown (12%)",
          "Stochastic (11%)",
          "Bollinger Bands %B (8%)",
          "Volume confirmation (6%)",
        ],
      },
      {
        type: "heading",
        level: 2,
        text: "From score to signal",
      },
      {
        type: "list",
        ordered: false,
        items: [
          "≥ +45 — Strong Buy",
          "≥ +15 — Buy",
          "−15 to +15 — Neutral (no-trade zone)",
          "> −45 — Sell",
          "≤ −45 — Strong Sell",
        ],
      },
      {
        type: "heading",
        level: 2,
        text: "Confidence and risk levels",
      },
      {
        type: "paragraph",
        text:
          "Confidence measures how strongly the seven factors agree with each other — it is not a probability of profit. Every analysis also includes support, resistance and pivot levels plus an illustrative ATR-based entry, stop and two targets for teaching purposes.",
      },
      {
        type: "blockquote",
        text: "Signals are technical and algorithmic, generated from price data. They are illustrative, can be wrong, and are not financial advice.",
        cite: "BlackVant risk disclosure",
      },
      {
        type: "paragraph",
        text:
          "Use the engine as a second opinion, not an order. Always conduct your own research and consult a licensed professional before trading.",
      },
    ],
  },
  {
    slug: "btcusd-weekly-outlook-structure-and-levels",
    title: "BTCUSD Weekly Outlook: Structure and Key Levels",
    description:
      "Market analysis of Bitcoin (BTCUSD) on the 1D timeframe: EMA stack, RSI, Bollinger position, support/resistance/pivot levels and an illustrative ATR-based trade plan.",
    category: "Market Analysis",
    tags: ["BTCUSD", "crypto", "market analysis", "levels"],
    author: AUTHOR,
    publishedAt: "2026-12-15T09:00:00Z",
    updatedAt: "2026-12-22T09:00:00Z",
    readingTime: "5 min read",
    coverImage: "/opengraph-image.png",
    canonicalPath: "/articles/btcusd-weekly-outlook-structure-and-levels",
    content: [
      {
        type: "heading",
        level: 2,
        text: "BTCUSD — where the structure stands",
      },
      {
        type: "paragraph",
        text:
          "Bitcoin is trading in a mixed regime on the daily timeframe. The EMA stack shows a bearish alignment (EMA20 below EMA50 below EMA200), while momentum indicators are beginning to diverge from price. No high-conviction edge exists until a clear close beyond the 20-bar structure levels.",
      },
      {
        type: "heading",
        level: 2,
        text: "Key levels to watch",
      },
      {
        type: "list",
        ordered: false,
        items: [
          "Resistance: $51,215.27",
          "Pivot: $49,724.58",
          "Support: $40,832.87",
        ],
      },
      {
        type: "heading",
        level: 2,
        text: "Illustrative plan (long bias, teaching aid)",
      },
      {
        type: "list",
        ordered: false,
        items: [
          "Entry: near pivot / support retest",
          "Stop: below the 20-bar low",
          "TP1: prior resistance zone",
          "TP2: extension target",
        ],
      },
      {
        type: "blockquote",
        text: "This is illustrative technical analysis only, not a recommendation to buy or sell Bitcoin. Crypto is volatile and you can lose capital.",
        cite: "BlackVant risk disclosure",
      },
      {
        type: "paragraph",
        text:
          "Wait for a confirmed daily close above resistance or below support before sizing any position. The engine's confidence reading tells you how much the factors agree — treat low-confinition setups as watch-only.",
      },
    ],
  },
  {
    slug: "eurusd-vs-gbpusd-forex-conviction-comparison",
    title: "EURUSD vs GBPUSD: Which Forex Pair Shows Stronger Conviction?",
    description:
      "Compare EURUSD and GBPUSD on the 4H timeframe using BlackVant's 7-factor engine — signal, score, confidence and the factors driving each pair.",
    category: "Market Analysis",
    tags: ["EURUSD", "GBPUSD", "forex", "comparison", "4H"],
    author: AUTHOR,
    publishedAt: "2026-12-18T10:30:00Z",
    updatedAt: "2026-12-18T10:30:00Z",
    readingTime: "4 min read",
    canonicalPath: "/articles/eurusd-vs-gbpusd-forex-conviction-comparison",
    content: [
      {
        type: "heading",
        level: 2,
        text: "Side-by-side: EURUSD and GBPUSD",
      },
      {
        type: "paragraph",
        text:
          "Both pairs are major forex instruments quoted against the US dollar, so they share macro drivers, but their technical setups can diverge sharply. Using BlackVant's engine on the 4H timeframe we can compare signal, score and confidence side by side.",
      },
      {
        type: "heading",
        level: 2,
        text: "What to compare",
      },
      {
        type: "list",
        ordered: false,
        items: [
          "Composite score (−100 to +100) and signal badge",
          "Confidence — how strongly the seven factors agree",
          "Trend stack — EMA20 / EMA50 / EMA200 alignment",
          "RSI pressure and MACD histogram direction",
          "Support, resistance and pivot levels",
        ],
      },
      {
        type: "heading",
        level: 2,
        text: "Reading the comparison",
      },
      {
        type: "paragraph",
        text:
          "A higher score with higher confidence suggests a clearer edge; a neutral score with mixed factors means the pair is choppy and better left alone. Use the AI Analyst to ask \"Compare EURUSD and GBPUSD\" for a grounded, engine-sourced answer.",
      },
      {
        type: "blockquote",
        text: "Forex prices shown to public visitors are indicative or delayed reference feeds and may not reflect execution pricing.",
        cite: "BlackVant market data disclaimer",
      },
    ],
  },
  {
    slug: "understanding-atr-trade-plans-entry-stop-targets",
    title: "Understanding ATR-Based Trade Plans: Entry, Stop and Targets",
    description:
      "How BlackVant builds an illustrative ATR(14)-based trade plan — entry, stop loss and two take-profit targets — and why it is a teaching aid, not an order.",
    category: "Education",
    tags: ["ATR", "trade plan", "risk management", "education"],
    author: AUTHOR,
    publishedAt: "2026-12-05T08:00:00Z",
    updatedAt: "2026-12-10T09:00:00Z",
    readingTime: "5 min read",
    canonicalPath: "/articles/understanding-atr-trade-plans-entry-stop-targets",
    content: [
      {
        type: "heading",
        level: 2,
        text: "What ATR tells you",
      },
      {
        type: "paragraph",
        text:
          "Average True Range (ATR(14)) measures recent volatility — how much an instrument typically moves. BlackVant uses it to size the distance between entry, stop loss and take-profit targets in an illustrative trade plan attached to every analysis.",
      },
      {
        type: "heading",
        level: 2,
        text: "Anatomy of the plan",
      },
      {
        type: "list",
        ordered: false,
        items: [
          "Entry — the suggested starting price based on the current bias (long or short).",
          "Stop loss — placed beyond recent structure to invalidate the setup if price moves against you.",
          "Take-profit 1 — a conservative first target near the next opposing level.",
          "Take-profit 2 — an extension target for a stronger move.",
          "Risk/reward ratios — so you can see the payoff of each target.",
        ],
      },
      {
        type: "heading",
        level: 2,
        text: "Important limitations",
      },
      {
        type: "paragraph",
        text:
          "The plan is an ATR-based illustration derived from recent price action. It is not a live order, not a guarantee, and not financial advice. Market conditions change and the plan can become stale quickly.",
      },
      {
        type: "blockquote",
        text: "Trading involves substantial risk of loss; past or simulated performance is not indicative of future results.",
        cite: "BlackVant risk disclosure",
      },
    ],
  },
  {
    slug: "using-the-screener-to-find-high-conviction-setups",
    title: "Using the Screener to Find High-Conviction Setups",
    description:
      "How to use BlackVant's market screener to rank all instruments by score, filter by market, signal or confidence, and jump into the chart that matters.",
    category: "Education",
    tags: ["screener", "forex", "crypto", "stocks", "education"],
    author: AUTHOR,
    publishedAt: "2026-11-25T09:00:00Z",
    updatedAt: "2026-12-01T09:00:00Z",
    readingTime: "4 min read",
    canonicalPath: "/articles/using-the-screener-to-find-high-conviction-setups",
    content: [
      {
        type: "heading",
        level: 2,
        text: "Scan 51 instruments from one screen",
      },
      {
        type: "paragraph",
        text:
          "The BlackVant screener ranks every tracked instrument — forex pairs and gold, leading crypto pairs, and US stocks and ETFs — by the engine's composite score. You can filter by market, signal and minimum confidence, then sort any column.",
      },
      {
        type: "heading",
        level: 2,
        text: "Finding conviction",
      },
      {
        type: "list",
        ordered: false,
        items: [
          "Filter by signal: Strong Buy, Buy, Neutral, Sell, Strong Sell",
          "Filter by minimum confidence so only factor-aligned setups show",
          "Sort by score to see the strongest bullish or bearish readings",
          "Click any instrument for the full analysis with indicators and levels",
        ],
      },
      {
        type: "heading",
        level: 2,
        text: "Next step",
      },
      {
        type: "paragraph",
        text:
          "Once a setup catches your eye, open its analysis page for the indicator dashboard, support/resistance/pivot levels and the ATR-based illustrative plan. Or ask the AI Analyst about the symbol for an engine-grounded answer.",
      },
    ],
  },
];

/** Look up an article by slug; returns undefined when not found. */
export function findArticle(slug: string): Article | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}

/** All articles sorted newest first. */
export function listArticles(): Article[] {
  return [...ARTICLES].sort((a, b) => {
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

/** Slugs of every public article — used by sitemap generation. */
export function articleSlugs(): string[] {
  return ARTICLES.map((a) => a.slug);
}
