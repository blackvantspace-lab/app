export const DISCLAIMER_TEXT =
  "Analytical/educational software only. Not financial advice. Trading involves risk. Crypto market data is live. Forex and equities may be shown as indicative or delayed reference feeds that lag the market and may not reflect execution pricing."

export const MARKET_DATA_DISCLAIMER =
  "Market data is clearly labelled as LIVE DATA, DELAYED DATA or INDICATIVE DATA depending on the selected instrument and feed availability. Analytical/educational software only. Not financial advice."


export const RISK_DISCLAIMER =
  "BlackVant provides technical and algorithmic market analysis for information and educational purposes only. Nothing on this site constitutes investment, financial, tax, or legal advice, nor a solicitation to buy or sell any instrument. Crypto market data is live. Forex and equities shown to public visitors are indicative or delayed reference feeds for analysis and may not reflect execution pricing. Trading involves substantial risk of loss; past or simulated performance is not indicative of future results. Always conduct your own research and consult a licensed professional where appropriate.";

export const BVSMART_COMPLIANCE_NOTE =
  "Access subject to eligibility and regional restrictions. Managed trading involves substantial risk. Not available in all jurisdictions.";

export const SITE_URL = "https://www.blackvant.space";
export const SITE_NAME = "BlackVant";
export const DEFAULT_TITLE = "BlackVant — AI Market Intelligence & Trading Terminal";
export const DEFAULT_DESCRIPTION =
  "BlackVant is an AI market intelligence and trading terminal for forex, crypto and stocks with 7-factor signals, a screener, risk levels and an AI analyst.";

export const ENGINE_FACTORS = [
  { name: "Trend / EMA stack", weight: 27 },
  { name: "MACD momentum", weight: 20 },
  { name: "RSI pressure", weight: 16 },
  { name: "Price structure", weight: 12 },
  { name: "Stochastic", weight: 11 },
  { name: "Bollinger bands", weight: 8 },
  { name: "Volume confirmation", weight: 6 },
];

export const PAYG_FEATURES = [
  { name: "AI Analyst", credits: 5, description: "One grounded AI Analyst message, answered from the latest 7-factor engine output." },
  { name: "Screener Export", credits: 10, description: "Export the filtered BlackVant market screener results." },
  { name: "Save Analysis", credits: 2, description: "Save an instrument analysis to your personal BlackVant library." },
];

export const BVSMART_PRODUCTS = [
  {
    name: "BVsmart Analysis",
    model: "Live · PAYG",
    description:
      "Live pay-as-you-go market intelligence in BVcredit: AI Analyst messages, screener exports and saved analysis, with no subscription required.",
  },
  {
    name: "BVsmart Plug-in",
    model: "Early Access · Beta",
    description:
      "Early Access / Beta broker plug-in for paper and live workflows. Hybrid pricing in BVcredit: session activation 50 BVcredit / week, 5 BVcredit per automated trade, and a 15% profit-share bonus on net profits (only when profitable).",
  },
  {
    name: "BVsmart Trading",
    model: "Early Access · Managed Pilot",
    description:
      "Early Access / Managed Pilot with an admin-defined profit-share percentage. Principal, profit share and PnL history are recorded in BVcredit.",
  },
];

export const FAQ_ITEMS = [
  {
    question: "What is BlackVant?",
    answer:
      "BlackVant is an AI market intelligence and trading terminal for forex, crypto and stocks. It turns price data into explainable signals with a transparent 7-factor engine, then adds a screener, risk levels and an AI analyst.",
  },
  {
    question: "Does BlackVant provide financial advice?",
    answer:
      "No. BlackVant is analytical and educational software only. Signals, scores and AI answers are generated from market data and may be wrong; they are not investment advice, a recommendation or a guarantee of profit.",
  },
  {
    question: "How does the 7-factor engine calculate a signal?",
    answer:
      "Each factor is scored and weighted: Trend/EMA 27%, MACD 20%, RSI 16%, Price Structure 12%, Stochastic 11%, Bollinger 8% and Volume 6%. The blended composite score ranges from -100 to +100, with a confidence reading and ATR-based entry, stop and target levels.",
  },
  {
    question: "Is BlackVant market data live, delayed or indicative?",
    answer:
      "Data is clearly labelled as LIVE DATA, DELAYED DATA or INDICATIVE DATA. Crypto prices come from a live feed; delayed and indicative prices are reference values that may lag the market and may not reflect execution pricing.",
  },
  {
    question: "What is BVcredit and how does PAYG pricing work?",
    answer:
      "BVcredit is BlackVant's usage unit: 1 USD = 100 BVcredit. Pay-as-you-go features are priced in BVcredit, for example AI Analyst 5 BVcredit, Screener Export 10 BVcredit and Save Analysis 2 BVcredit.",
  },
  {
    question: "What are BVsmart Analysis, BVsmart Plug-in and BVsmart Trading?",
    answer:
      "BVsmart Analysis is the live PAYG research suite. BVsmart Plug-in is in Early Access / Beta and connects broker workflows with hybrid pricing in BVcredit: session activation 50 BVcredit / week, 5 BVcredit per automated trade, and a 15% profit-share bonus on net profits (only when profitable). BVsmart Trading is an Early Access / Managed Pilot with an admin-defined profit-share percentage.",
  },
  {
    question: "What markets and instruments does BlackVant cover?",
    answer:
      "BlackVant tracks 51 instruments across three asset classes: 11 forex pairs and gold, 20 leading crypto pairs, and 20 US stocks and ETFs. Every instrument is scored by the same engine on every supported timeframe.",
  },
  {
    question: "How do I create a BlackVant account?",
    answer:
      "Create a free account at /register, then sign in to the Members Area. The member area, wallets, API routes and admin tools require authentication and are excluded from search indexing.",
  },
];

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === "/" ? "/" : item.path}`,
    })),
  };
}

export function faqJsonLd(items: Array<{ question: string; answer: string }> = FAQ_ITEMS) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
