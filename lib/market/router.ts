import { demoQuote, generateCandles } from "@/lib/demo";
import type { Candle, Instrument, Quote, Timeframe } from "@/lib/types";
import type { MarketFetchOptions, MarketHistoryResult, ProviderSelection } from "./types";
import { getBinanceHistory, getBinanceQuote, getBinanceQuotes, isBinanceSupported } from "./providers/binance";
import { getTwelveHistory, getTwelveQuote, hasTwelveDataKey } from "./providers/twelvedata";
import { getFinnhubHistory, getFinnhubQuote, hasFinnhubKey, isFinnhubSupported } from "./providers/finnhub";

export type ProviderName = "Binance" | "TwelveData" | "Finnhub" | "Demo";
type Operation = "quote" | "history";

// Failover order per asset class. Unconfigured providers are skipped at runtime.
export const PROVIDER_CHAINS: Record<"crypto" | "forex" | "stocks", ProviderName[]> = {
  crypto: ["Binance", "Finnhub", "Demo"],
  forex: ["TwelveData", "Finnhub", "Demo"],
  stocks: ["TwelveData", "Finnhub", "Demo"],
};

type CooldownState = { until: number; reason: string };
type CacheEntry = { expires: number; value: unknown };
type RouterGlobals = {
  __bvProviderCooldowns?: Map<string, CooldownState>;
  __bvRouterQuoteCache?: Map<string, CacheEntry>;
  __bvRouterHistoryCache?: Map<string, CacheEntry>;
};

const globals = globalThis as unknown as RouterGlobals;
const COOLDOWNS = globals.__bvProviderCooldowns ?? new Map<string, CooldownState>();
const QUOTE_CACHE = globals.__bvRouterQuoteCache ?? new Map<string, CacheEntry>();
const HISTORY_CACHE = globals.__bvRouterHistoryCache ?? new Map<string, CacheEntry>();
globals.__bvProviderCooldowns = COOLDOWNS;
globals.__bvRouterQuoteCache = QUOTE_CACHE;
globals.__bvRouterHistoryCache = HISTORY_CACHE;

const LIVE_CACHE_MS = 30_000;
const DELAYED_CACHE_MS = 120_000;
const DEMO_CACHE_MS = 60_000;
// Fallback (indicative) snapshots stay cached for at least 60s so a rate
// limited provider chain is never re-hit on every panel refresh.
const FALLBACK_CACHE_MS = 60_000;
const RATE_LIMIT_COOLDOWN_MS = 60_000;
const DAILY_QUOTA_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const AUTH_COOLDOWN_MS = 30 * 60 * 1000;

function providerConfigured(provider: ProviderName): boolean {
  if (provider === "TwelveData") return hasTwelveDataKey();
  if (provider === "Finnhub") return hasFinnhubKey();
  return true; // Binance public + Demo
}

function providerApplies(provider: ProviderName, inst: Instrument): boolean {
  if (provider === "Demo") return true;
  if (provider === "Binance") return inst.market === "crypto" && isBinanceSupported(inst.symbol);
  if (provider === "TwelveData") return inst.market === "forex" || inst.market === "stocks";
  if (provider === "Finnhub") return isFinnhubSupported(inst);
  return false;
}

function cooldownKey(provider: ProviderName, market?: string, operation?: Operation): string {
  return market && operation ? `${provider}:${operation}:${market}` : provider;
}

function activeCooldown(key: string): CooldownState | null {
  const entry = COOLDOWNS.get(key);
  if (!entry) return null;
  if (entry.until <= Date.now()) {
    COOLDOWNS.delete(key);
    return null;
  }
  return entry;
}

/**
 * A provider is cooled down either globally (rate limit, quota, auth, network)
 * or for a specific operation + asset class (403 plan/symbol restriction).
 */
export function isProviderCoolingDown(provider: ProviderName, market?: string, operation: Operation = "quote"): boolean {
  if (activeCooldown(cooldownKey(provider))) return true;
  if (market && activeCooldown(cooldownKey(provider, market, operation))) return true;
  return false;
}

export function getProviderCooldownRemaining(provider: ProviderName): number {
  const entry = activeCooldown(cooldownKey(provider));
  if (!entry) return 0;
  return Math.max(0, entry.until - Date.now());
}

export function clearProviderCooldown(provider?: ProviderName): void {
  if (!provider) {
    COOLDOWNS.clear();
    return;
  }
  for (const key of Array.from(COOLDOWNS.keys())) {
    if (key === provider || key.startsWith(`${provider}:`)) COOLDOWNS.delete(key);
  }
}

function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name} ${error.message}`;
  return String(error);
}

function sanitizeLogText(text: string): string {
  return text
    .replace(/apikey=[^&\s"']+/gi, "apikey=***")
    .replace(/token=[^&\s"']+/gi, "token=***")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer ***")
    .slice(0, 180);
}

function markProviderFailure(provider: ProviderName, error: unknown, inst: Instrument, operation: Operation): void {
  const text = errorText(error);
  const safeText = sanitizeLogText(text);
  // The local per-instance budget is only a self-throttle; do not cool down the real provider for it.
  if (/local budget|rate limit budget reached/i.test(text)) {
    console.warn(`[market-router] ${provider} local budget reached; trying next provider for ${inst.symbol}`);
    return;
  }
  let cooldown = 0;
  let reason = "provider_error";
  let scoped = false;
  if (/quota|daily|per day|credits? (exceeded|limit|used)|limit.*day|monthly|plan limit/i.test(text)) {
    cooldown = DAILY_QUOTA_COOLDOWN_MS;
    reason = "daily_quota";
  } else if (/\b429\b|rate.?limit|too many requests/i.test(text)) {
    cooldown = RATE_LIMIT_COOLDOWN_MS;
    reason = "rate_limit";
  } else if (/\b401\b|invalid api key|unauthori[sz]ed/i.test(text)) {
    cooldown = AUTH_COOLDOWN_MS;
    reason = "auth_error";
  } else if (/\b403\b|\b451\b/.test(text)) {
    cooldown = RATE_LIMIT_COOLDOWN_MS;
    reason = "forbidden";
    scoped = true;
  } else if (/\b5\d\d\b|timeout|timed out|abort|network|fetch failed|unavailable/i.test(text)) {
    cooldown = RATE_LIMIT_COOLDOWN_MS;
    reason = "upstream_unavailable";
  }
  if (cooldown > 0) {
    const key = scoped ? cooldownKey(provider, inst.market, operation) : cooldownKey(provider);
    COOLDOWNS.set(key, { until: Date.now() + cooldown, reason });
    console.warn(
      `[market-router] ${provider} failed for ${operation}/${inst.market}: ${safeText} -> cooldown ${Math.round(cooldown / 1000)}s (${reason})`,
    );
  } else {
    console.warn(`[market-router] ${provider} failed for ${operation}/${inst.market}: ${safeText}`);
  }
}

function activeChain(inst: Instrument, options: MarketFetchOptions = {}): ProviderName[] {
  const chain = PROVIDER_CHAINS[inst.market] ?? ["Demo"];
  return chain.filter((p) => {
    if (p === "TwelveData" && options.allowForexStocks === false) return false;
    if (p === "Finnhub" && options.allowStockFallback === false) return false;
    if (p === "Binance" && options.allowCrypto === false) return false;
    return providerConfigured(p) && providerApplies(p, inst);
  });
}

function optionVariant(options: MarketFetchOptions = {}): string {
  return `${options.allowCrypto === false ? 0 : 1}${options.allowForexStocks === false ? 0 : 1}${options.allowStockFallback === false ? 0 : 1}`;
}

function modeForProvider(provider: ProviderName): "live" | "delayed" | "demo" {
  if (provider === "Binance") return "live";
  if (provider === "TwelveData" || provider === "Finnhub") return "delayed";
  return "demo";
}

export function resolveProviderSelection(inst: Instrument): ProviderSelection {
  const chain = activeChain(inst);
  const available = chain.find((p) => p === "Demo" || !isProviderCoolingDown(p, inst.market, "quote")) ?? "Demo";
  return { provider: available, mode: modeForProvider(available) };
}

function demoQuoteFor(inst: Instrument): Quote {
  return { ...demoQuote(inst), source: "Demo", dataMode: "demo", provider: "Demo" };
}

function demoHistory(inst: Instrument, tf: Timeframe, limit: number): Candle[] {
  return generateCandles(inst, tf, Math.max(60, Math.min(limit, 500)));
}

function cacheTtl(mode: "live" | "delayed" | "demo", fallback: boolean): number {
  if (fallback) return FALLBACK_CACHE_MS;
  if (mode === "live") return LIVE_CACHE_MS;
  if (mode === "delayed") return DELAYED_CACHE_MS;
  return DEMO_CACHE_MS;
}

function getCachedQuote(symbol: string): Quote | null {
  const entry = QUOTE_CACHE.get(symbol);
  if (entry && entry.expires > Date.now()) return entry.value as Quote;
  if (entry) QUOTE_CACHE.delete(symbol);
  return null;
}

export async function getRouterQuote(inst: Instrument, options: MarketFetchOptions = {}): Promise<Quote> {
  const cacheKey = `${inst.symbol}:${optionVariant(options)}`;
  const cached = getCachedQuote(cacheKey);
  if (cached) return cached;

  const chain = activeChain(inst, options);
  for (const provider of chain) {
    if (provider !== "Demo" && isProviderCoolingDown(provider, inst.market, "quote")) continue;
    try {
      let quote: Quote;
      if (provider === "Binance") quote = await getBinanceQuote(inst);
      else if (provider === "TwelveData") quote = await getTwelveQuote(inst);
      else if (provider === "Finnhub") quote = await getFinnhubQuote(inst);
      else quote = demoQuoteFor(inst);
      const ttl = cacheTtl(quote.dataMode, false);
      QUOTE_CACHE.set(cacheKey, { expires: Date.now() + ttl, value: quote });
      return quote;
    } catch (error) {
      if (provider === "Demo") break;
      markProviderFailure(provider, error, inst, "quote");
    }
  }

  const fallbackQuote = demoQuoteFor(inst);
  QUOTE_CACHE.set(cacheKey, { expires: Date.now() + FALLBACK_CACHE_MS, value: fallbackQuote });
  return fallbackQuote;
}

export async function getRouterQuotes(insts: Instrument[], options: MarketFetchOptions = {}): Promise<Quote[]> {
  const results = new Map<string, Quote>();
  const missing: Instrument[] = [];
  const variant = optionVariant(options);

  for (const inst of insts) {
    const cached = getCachedQuote(`${inst.symbol}:${variant}`);
    if (cached) results.set(inst.symbol, cached);
    else missing.push(inst);
  }

  // Batch all Binance-supported crypto requests in a single public API call.
  const binanceEligible =
    options.allowCrypto === false
      ? []
      : missing.filter(
          (inst) =>
            inst.market === "crypto" &&
            isBinanceSupported(inst.symbol) &&
            providerConfigured("Binance") &&
            !isProviderCoolingDown("Binance"),
        );
  if (binanceEligible.length) {
    try {
      const quotes = await getBinanceQuotes(binanceEligible);
      for (const quote of quotes) {
        results.set(quote.symbol, quote);
        QUOTE_CACHE.set(`${quote.symbol}:${variant}`, { expires: Date.now() + LIVE_CACHE_MS, value: quote });
      }
    } catch (error) {
      const first = binanceEligible[0];
      if (first) markProviderFailure("Binance", error, first, "quote");
    }
  }

  const remaining = missing.filter((inst) => !results.has(inst.symbol));
  // Fetch forex first in request order so limited Twelve Data credits go to FX majors
  // before stocks (stocks fail over to Finnhub quotes). This also keeps ordering deterministic.
  const forex = remaining.filter((inst) => inst.market === "forex");
  for (const inst of forex) {
    results.set(inst.symbol, await getRouterQuote(inst, options));
  }
  const rest = remaining.filter((inst) => inst.market !== "forex");
  await Promise.all(
    rest.map(async (inst) => {
      if (results.has(inst.symbol)) return;
      results.set(inst.symbol, await getRouterQuote(inst, options));
    }),
  );

  return insts.map((inst) => results.get(inst.symbol) ?? demoQuoteFor(inst));
}

export async function getRouterHistory(
  inst: Instrument,
  timeframe: Timeframe,
  limit: number,
  options: MarketFetchOptions = {},
): Promise<MarketHistoryResult> {
  const safeLimit = Math.max(60, Math.min(Math.floor(limit) || 260, 500));
  const cacheKey = `${inst.symbol}:${timeframe}:${safeLimit}:${optionVariant(options)}`;
  const cached = HISTORY_CACHE.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.value as MarketHistoryResult;

  const chain = activeChain(inst, options);
  for (const provider of chain) {
    if (provider !== "Demo" && isProviderCoolingDown(provider, inst.market, "history")) continue;
    try {
      let candles: Candle[];
      if (provider === "Binance") candles = await getBinanceHistory(inst, timeframe, safeLimit);
      else if (provider === "TwelveData") candles = await getTwelveHistory(inst, timeframe, safeLimit);
      else if (provider === "Finnhub") candles = await getFinnhubHistory(inst, timeframe, safeLimit);
      else candles = demoHistory(inst, timeframe, safeLimit);

      const dataMode = provider === "Demo" ? "demo" : modeForProvider(provider);
      const result: MarketHistoryResult = {
        symbol: inst.symbol,
        timeframe,
        candles,
        dataMode,
        source: provider,
        provider,
        updatedAt: Date.now(),
      };
      HISTORY_CACHE.set(cacheKey, { expires: Date.now() + cacheTtl(dataMode, false), value: result });
      return result;
    } catch (error) {
      if (provider === "Demo") break;
      markProviderFailure(provider, error, inst, "history");
    }
  }

  const fallback: MarketHistoryResult = {
    symbol: inst.symbol,
    timeframe,
    candles: demoHistory(inst, timeframe, safeLimit),
    dataMode: "demo",
    source: "Demo",
    provider: "Demo",
    updatedAt: Date.now(),
  };
  HISTORY_CACHE.set(cacheKey, { expires: Date.now() + FALLBACK_CACHE_MS, value: fallback });
  return fallback;
}
