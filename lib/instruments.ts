import type { Instrument, Market, Timeframe } from "./types";

export const INSTRUMENTS: Instrument[] = [
  // ------------------------------ FOREX ------------------------------
  {
    symbol: "EURUSD",
    name: "Euro / US Dollar",
    market: "forex",
    base: 1.0862,
    decimals: 4,
    volatility: 0.0048,
    trend: 0.0005,
    liquidity: 1_900_000_000,
    prefix: "",
    aliases: ["eurusd", "eur/usd", "euro", "fibre"],
  },
  {
    symbol: "GBPUSD",
    name: "British Pound / US Dollar",
    market: "forex",
    base: 1.2715,
    decimals: 4,
    volatility: 0.0055,
    trend: -0.0003,
    liquidity: 1_100_000_000,
    prefix: "",
    aliases: ["gbpusd", "gbp/usd", "pound", "sterling", "cable"],
  },
  {
    symbol: "USDJPY",
    name: "US Dollar / Japanese Yen",
    market: "forex",
    base: 156.42,
    decimals: 2,
    volatility: 0.0062,
    trend: 0.0009,
    liquidity: 1_400_000_000,
    prefix: "",
    aliases: ["usdjpy", "usd/jpy", "yen"],
  },
  {
    symbol: "AUDUSD",
    name: "Australian Dollar / US Dollar",
    market: "forex",
    base: 0.6584,
    decimals: 4,
    volatility: 0.006,
    trend: -0.0006,
    liquidity: 520_000_000,
    prefix: "",
    aliases: ["audusd", "aud/usd", "aussie"],
  },
  {
    symbol: "USDCAD",
    name: "US Dollar / Canadian Dollar",
    market: "forex",
    base: 1.3688,
    decimals: 4,
    volatility: 0.0045,
    trend: 0.0002,
    liquidity: 480_000_000,
    prefix: "",
    aliases: ["usdcad", "usd/cad", "loonie"],
  },
  {
    symbol: "XAUUSD",
    name: "Gold Spot / US Dollar",
    market: "forex",
    base: 2352.4,
    decimals: 2,
    volatility: 0.0095,
    trend: 0.0011,
    liquidity: 2_600_000_000,
    prefix: "$",
    aliases: ["xauusd", "xau/usd", "gold", "gold spot"],
  },

  // ------------------------------ CRYPTO ------------------------------
  {
    symbol: "BTCUSD",
    name: "Bitcoin",
    market: "crypto",
    base: 97250,
    decimals: 2,
    volatility: 0.032,
    trend: 0.0052,
    liquidity: 42_000_000_000,
    prefix: "$",
    aliases: ["btcusd", "btc", "bitcoin"],
  },
  {
    symbol: "ETHUSD",
    name: "Ethereum",
    market: "crypto",
    base: 3412.8,
    decimals: 2,
    volatility: 0.038,
    trend: 0.0006,
    liquidity: 18_500_000_000,
    prefix: "$",
    aliases: ["ethusd", "eth", "ethereum", "ether"],
  },
  {
    symbol: "SOLUSD",
    name: "Solana",
    market: "crypto",
    base: 198.4,
    decimals: 2,
    volatility: 0.052,
    trend: 0.0018,
    liquidity: 4_200_000_000,
    prefix: "$",
    aliases: ["solusd", "sol", "solana"],
  },
  {
    symbol: "BNBUSD",
    name: "BNB",
    market: "crypto",
    base: 612.3,
    decimals: 2,
    volatility: 0.036,
    trend: -0.0004,
    liquidity: 1_800_000_000,
    prefix: "$",
    aliases: ["bnbusd", "bnb", "binance coin"],
  },
  {
    symbol: "XRPUSD",
    name: "XRP",
    market: "crypto",
    base: 2.183,
    decimals: 4,
    volatility: 0.05,
    trend: -0.0012,
    liquidity: 3_600_000_000,
    prefix: "$",
    aliases: ["xrpusd", "xrp", "ripple"],
  },

  // ------------------------------ STOCKS ------------------------------
  {
    symbol: "AAPL",
    name: "Apple Inc.",
    market: "stocks",
    base: 232.4,
    decimals: 2,
    volatility: 0.017,
    trend: 0.0008,
    liquidity: 9_800_000_000,
    prefix: "$",
    aliases: ["aapl", "apple"],
  },
  {
    symbol: "MSFT",
    name: "Microsoft Corp.",
    market: "stocks",
    base: 438.6,
    decimals: 2,
    volatility: 0.016,
    trend: 0.0006,
    liquidity: 7_100_000_000,
    prefix: "$",
    aliases: ["msft", "microsoft"],
  },
  {
    symbol: "NVDA",
    name: "NVIDIA Corp.",
    market: "stocks",
    base: 138.2,
    decimals: 2,
    volatility: 0.03,
    trend: 0.0017,
    liquidity: 16_400_000_000,
    prefix: "$",
    aliases: ["nvda", "nvidia"],
  },
  {
    symbol: "TSLA",
    name: "Tesla Inc.",
    market: "stocks",
    base: 342.7,
    decimals: 2,
    volatility: 0.034,
    trend: -0.0009,
    liquidity: 12_800_000_000,
    prefix: "$",
    aliases: ["tsla", "tesla"],
  },
  {
    symbol: "AMZN",
    name: "Amazon.com Inc.",
    market: "stocks",
    base: 224.5,
    decimals: 2,
    volatility: 0.019,
    trend: 0.0005,
    liquidity: 6_400_000_000,
    prefix: "$",
    aliases: ["amzn", "amazon"],
  },
  {
    symbol: "GOOGL",
    name: "Alphabet Inc.",
    market: "stocks",
    base: 191.3,
    decimals: 2,
    volatility: 0.02,
    trend: 0.0003,
    liquidity: 4_900_000_000,
    prefix: "$",
    aliases: ["googl", "google", "alphabet"],
  },
  {
    symbol: "META",
    name: "Meta Platforms Inc.",
    market: "stocks",
    base: 612.8,
    decimals: 2,
    volatility: 0.023,
    trend: 0.0007,
    liquidity: 5_600_000_000,
    prefix: "$",
    aliases: ["meta", "facebook"],
  },
  {
    symbol: "SPY",
    name: "SPDR S&P 500 ETF",
    market: "stocks",
    base: 598.2,
    decimals: 2,
    volatility: 0.011,
    trend: 0.0004,
    liquidity: 21_000_000_000,
    prefix: "$",
    aliases: ["spy", "s&p 500", "s&p500", "sp500", "snp500"],
  },
  {
    symbol: "QQQ",
    name: "Invesco QQQ Trust",
    market: "stocks",
    base: 520.4,
    decimals: 2,
    volatility: 0.014,
    trend: 0.0007,
    liquidity: 18_000_000_000,
    prefix: "$",
    aliases: ["qqq", "nasdaq 100", "nasdaq-100", "invesco qqq"],
  },
  {
    symbol: "AMD",
    name: "Advanced Micro Devices Inc.",
    market: "stocks",
    base: 168.9,
    decimals: 2,
    volatility: 0.028,
    trend: 0.0009,
    liquidity: 8_200_000_000,
    prefix: "$",
    aliases: ["amd", "advanced micro devices"],
  },
  {
    symbol: "NFLX",
    name: "Netflix Inc.",
    market: "stocks",
    base: 912.5,
    decimals: 2,
    volatility: 0.021,
    trend: 0.0006,
    liquidity: 4_600_000_000,
    prefix: "$",
    aliases: ["nflx", "netflix"],
  },
];

export const MARKET_LABELS: Record<Market, string> = {
  forex: "Forex",
  crypto: "Crypto",
  stocks: "Stocks",
};

export const MARKETS: Market[] = ["forex", "crypto", "stocks"];

export const TIMEFRAMES: Timeframe[] = ["1H", "4H", "1D"];

const BY_SYMBOL = new Map(INSTRUMENTS.map((i) => [i.symbol, i]));

export function getInstrument(symbol: string): Instrument | undefined {
  return BY_SYMBOL.get(symbol.toUpperCase());
}

export function instrumentsByMarket(market?: Market): Instrument[] {
  return market ? INSTRUMENTS.filter((i) => i.market === market) : INSTRUMENTS;
}

/** Find instruments referenced in free text (used by the AI analyst). */
export function findInstruments(text: string): Instrument[] {
  const lower = text.toLowerCase();
  const found: Instrument[] = [];
  for (const inst of INSTRUMENTS) {
    const hit = inst.aliases.some((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(lower);
    });
    if (hit) found.push(inst);
  }
  return found;
}
