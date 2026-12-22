"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn, formatPct, formatPrice, MARKET_LABEL, timeAgo } from "@/lib/format";
import type { CommunityPost, Market, SignalType } from "@/lib/types";
import { IconArrow, IconChat, IconSparkles, IconUsers } from "./Icons";
import { SignalBadge } from "./SignalBadge";
import { btcCommunityExample } from "@/lib/community-examples";

export interface TrendingItem {
  symbol: string;
  name: string;
  market: Market;
  price: number;
  changePct: number;
  decimals: number;
  prefix: string;
  signal: SignalType;
  score: number;
}

export interface CommunityInstrument {
  symbol: string;
  name: string;
  market: Market;
}

type FeedTab = "all" | "forex" | "crypto" | "stocks" | "general";
type Sentiment = "bullish" | "bearish" | "neutral";
type SortMode = "latest" | "top";

const STORAGE_KEY = "blackvant:community:v2";
const NAME_KEY = "blackvant:community:name";

const MIN = 60_000;
const HOUR = 3_600_000;

function seedPosts(now: number, btc?: TrendingItem): CommunityPost[] {
  const btcExample = btcCommunityExample(btc?.signal ?? "NEUTRAL", btc?.score ?? 0);
  return [
    {
      id: "seed-1",
      author: "Aina_R",
      role: "Swing trader",
      symbol: "EURUSD",
      sentiment: "bullish",
      body: "EURUSD finally reclaimed the EMA50 on the 4H and held the retest. RSI is around 57 so there's room before it gets stretched. Watching the weekly candle close before sizing up.",
      createdAt: now - 14 * MIN,
      likes: 24,
    },
    {
      id: "seed-2",
      author: "quantumkai",
      role: "Quant analyst",
      symbol: "BTCUSD",
      sentiment: btcExample.sentiment,
      body: btcExample.body,
      createdAt: now - 38 * MIN,
      likes: 58,
    },
    {
      id: "seed-3",
      author: "TradeWithZara",
      role: "Day trader",
      symbol: "NVDA",
      sentiment: "neutral",
      body: "NVDA is coiled between support and resistance after a big run. No edge until price breaks the range with volume — sometimes the best trade is patience.",
      createdAt: now - 1 * HOUR,
      likes: 31,
    },
    {
      id: "seed-4",
      author: "ValueSeeker",
      role: "Long-term investor",
      symbol: "AAPL",
      sentiment: "bullish",
      body: "Adding slowly to AAPL on weakness. Price is still above the EMA200, and I care far more about that structural trend than the daily noise.",
      createdAt: now - 2 * HOUR,
      likes: 19,
    },
    {
      id: "seed-5",
      author: "FibQueen",
      role: "Technical analyst",
      symbol: "XAUUSD",
      sentiment: "bearish",
      body: "Gold RSI is stretched on the 4H and the candle printed a long upper wick into resistance. Tightening stops on longs here; not adding until momentum cools off.",
      createdAt: now - 3 * HOUR,
      likes: 42,
    },
    {
      id: "seed-6",
      author: "DeltaOne",
      role: "Options trader",
      symbol: "SPY",
      sentiment: "neutral",
      body: "SPY is the market's heartbeat this week. It's range-bound between the pivot and resistance to my eye, so I'm selling premium around the pivot rather than chasing direction.",
      createdAt: now - 5 * HOUR,
      likes: 12,
    },
  ];
}

const AVATAR_GRADIENTS = [
  "from-[#00e5cc]/30 to-[#10b981]/5 text-mint",
  "from-[#8b7bff]/30 to-[#8b7bff]/5 text-violet",
  "from-[#e2c07d]/30 to-[#e2c07d]/5 text-amber",
  "from-[#ff5c7a]/30 to-[#ff5c7a]/5 text-bear",
  "from-[#22d3ee]/30 to-[#22d3ee]/5 text-[#67e8f9]",
];

function avatarFor(author: string) {
  let h = 0;
  for (let i = 0; i < author.length; i++) h = (h * 31 + author.charCodeAt(i)) >>> 0;
  const initials = author
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "BV";
  return { initials, gradient: AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length] };
}

const SENTIMENT_STYLES: Record<Sentiment, string> = {
  bullish: "bg-mint/10 text-mint border-mint/25",
  bearish: "bg-bear/10 text-bear border-bear/25",
  neutral: "bg-white/[0.04] text-muted border-white/10",
};

const SENTIMENT_ARROW: Record<Sentiment, string> = { bullish: "▲", bearish: "▼", neutral: "◆" };

export function CommunityView({
  trending,
  instruments,
}: {
  trending: TrendingItem[];
  instruments: CommunityInstrument[];
}) {
  const [seeds] = useState<CommunityPost[]>(() =>
    seedPosts(Date.now(), trending.find((item) => item.symbol === "BTCUSD")),
  );
  const [posts, setPosts] = useState<CommunityPost[]>(seeds);
  const [name, setName] = useState("");
  const [tab, setTab] = useState<FeedTab>("all");
  const [sort, setSort] = useState<SortMode>("latest");
  const [loaded, setLoaded] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Composer state
  const [author, setAuthor] = useState("");
  const [symbol, setSymbol] = useState("");
  const [sentiment, setSentiment] = useState<Sentiment>("bullish");
  const [body, setBody] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [justPosted, setJustPosted] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  const marketBySymbol = useMemo(() => {
    const map: Record<string, Market> = {};
    for (const i of instruments) map[i.symbol] = i.market;
    return map;
  }, [instruments]);

  // Load persisted state after mount (localStorage is client-only).
  useEffect(() => {
    setHydrated(true);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { posts?: CommunityPost[] };
        if (Array.isArray(parsed.posts) && parsed.posts.length > 0) setPosts(parsed.posts);
      }
      const storedName = localStorage.getItem(NAME_KEY);
      if (storedName) {
        setName(storedName);
        setAuthor(storedName);
      }
    } catch {
      // ignore corrupted storage
    }
    setLoaded(true);
  }, []);

  // Persist.
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ posts }));
    } catch {
      // storage might be full or unavailable
    }
  }, [posts, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try {
      if (name.trim()) localStorage.setItem(NAME_KEY, name.trim());
    } catch {
      // ignore
    }
  }, [name, loaded]);

  const counts = useMemo(() => {
    const c = { all: posts.length, forex: 0, crypto: 0, stocks: 0, general: 0 };
    for (const p of posts) {
      if (!p.symbol) c.general += 1;
      else {
        const m = marketBySymbol[p.symbol];
        if (m) c[m] += 1;
      }
    }
    return c;
  }, [posts, marketBySymbol]);

  const visible = useMemo(() => {
    const list = posts.filter((p) => {
      if (tab === "all") return true;
      if (tab === "general") return !p.symbol;
      return p.symbol ? marketBySymbol[p.symbol] === tab : false;
    });
    return [...list].sort((a, b) => (sort === "top" ? b.likes - a.likes || b.createdAt - a.createdAt : b.createdAt - a.createdAt));
  }, [posts, tab, sort, marketBySymbol]);

  function toggleLike(id: string) {
    setPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } : p)),
    );
  }

  function submitPost(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    const who = (author.trim() || name.trim() || "Guest trader").slice(0, 28);
    if (text.length < 8) {
      setFormError("Write at least a sentence or two (8+ characters) so others can follow your idea.");
      return;
    }
    if (text.length > 480) {
      setFormError("Keep posts under 480 characters.");
      return;
    }
    const post: CommunityPost = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author: who,
      role: "Community member",
      symbol: symbol || null,
      sentiment,
      body: text,
      createdAt: Date.now(),
      likes: 1,
      liked: true,
    };
    setPosts((prev) => [post, ...prev]);
    setBody("");
    setFormError(null);
    setJustPosted(true);
    setName(who);
    setTab("all");
    setSort("latest");
    window.setTimeout(() => setJustPosted(false), 3200);
    window.setTimeout(() => feedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  const TABS: Array<{ key: FeedTab; label: string }> = [
    { key: "all", label: "All posts" },
    { key: "forex", label: "Forex" },
    { key: "crypto", label: "Crypto" },
    { key: "stocks", label: "Stocks" },
    { key: "general", label: "General" },
  ];

  return (
    <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-12">
      {/* ============================ MAIN COLUMN ============================ */}
      <div className="w-full max-w-full min-w-0 space-y-5 lg:col-span-8">
        {/* Composer */}
        <form onSubmit={submitPost} className="card box-border w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="label">Share an idea</p>
              <h2 className="mt-1 break-words font-display text-lg font-semibold text-white">What are you watching?</h2>
            </div>
            <span className="hidden items-center gap-1.5 rounded-full border border-line bg-white/[0.02] px-3 py-1.5 text-[11px] text-faint sm:inline-flex">
              <IconUsers className="h-3.5 w-3.5" /> Saved in this browser
            </span>
          </div>

          <div className="mt-4 grid w-full min-w-0 gap-3 sm:grid-cols-3">
            <label className="block w-full min-w-0 sm:col-span-1">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wider text-faint uppercase">Display name</span>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                maxLength={28}
                placeholder="e.g. Ali_Trader"
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line bg-ink/70 px-3.5 py-2.5 text-sm text-fg placeholder:text-faint focus:border-mint/40 focus:outline-none"
              />
            </label>
            <label className="block w-full min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wider text-faint uppercase">Ticker (optional)</span>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line bg-ink px-3.5 py-2.5 text-sm text-fg focus:border-mint/40 focus:outline-none"
              >
                <option value="">General — no ticker</option>
                {(["forex", "crypto", "stocks"] as Market[]).map((m) => (
                  <optgroup key={m} label={MARKET_LABEL[m]}>
                    {instruments
                      .filter((i) => i.market === m)
                      .map((i) => (
                        <option key={i.symbol} value={i.symbol}>
                          {i.symbol} — {i.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="w-full min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wider text-faint uppercase">Your bias</span>
              <div className="grid w-full min-w-0 grid-cols-3 gap-2" role="group" aria-label="Sentiment">
                {(Object.keys(SENTIMENT_STYLES) as Sentiment[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={sentiment === s}
                    onClick={() => setSentiment(s)}
                    className={cn(
                      "flex min-w-0 w-full items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2 py-2 text-[11px] font-semibold capitalize transition-colors sm:text-sm",
                      sentiment === s ? SENTIMENT_STYLES[s] : "border-line bg-white/[0.02] text-muted hover:text-fg",
                    )}
                  >
                    {SENTIMENT_ARROW[s]} {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="mt-3 block w-full min-w-0">
            <span className="mb-1.5 block text-[11px] font-semibold tracking-wider text-faint uppercase">Your post</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={3}
              maxLength={480}
              placeholder="Share a thesis, a level you're watching or a lesson you learned…"
              className="box-border block w-full min-w-0 max-w-full resize-y rounded-xl border border-line bg-ink/70 px-3.5 py-3 text-sm leading-relaxed text-fg placeholder:text-faint focus:border-mint/40 focus:outline-none"
            />
          </label>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              {formError ? (
                <span className="text-bear">{formError}</span>
              ) : justPosted ? (
                <span className="font-medium text-mint">Posted — your idea is now at the top of the feed.</span>
              ) : (
                <span className="text-faint">
                  {body.trim().length}/480 · Ideas only. No pump talk, no guarantees, no personalised advice.
                </span>
              )}
            </div>
            <button type="submit" className="btn btn-primary w-full !px-5 !py-2.5 sm:w-auto">
              <IconSparkles className="h-4 w-4" />
              Post idea
            </button>
          </div>
        </form>

        {/* Feed */}
        <div ref={feedRef} className="w-full max-w-full min-w-0 scroll-mt-24">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto" role="tablist" aria-label="Feed filter">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    tab === t.key ? "bg-mint text-ink" : "border border-line bg-white/[0.02] text-muted hover:text-fg",
                  )}
                >
                  {t.label}
                  <span className={cn("num text-[10px]", tab === t.key ? "text-ink/60" : "text-faint")}>{counts[t.key]}</span>
                </button>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-1 rounded-full border border-line bg-ink/60 p-1">
              {(["latest", "top"] as SortMode[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSort(s)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors",
                    sort === s ? "bg-white/10 text-white" : "text-muted hover:text-fg",
                  )}
                >
                  {s === "latest" ? "Latest" : "Most liked"}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 w-full max-w-full min-w-0 space-y-4">
            {visible.map((p) => {
              const av = avatarFor(p.author);
              const market = p.symbol ? marketBySymbol[p.symbol] : undefined;
              return (
                <article key={p.id} className="card card-hover w-full max-w-full min-w-0 overflow-hidden break-words p-4 sm:p-6">
                  <div className="flex items-start gap-3">
                    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-gradient-to-br text-xs font-bold", av.gradient)}>
                      {av.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold text-white">{p.author}</span>
                        <span className="text-xs text-faint">· {p.role}</span>
                        <span className="text-xs text-faint" suppressHydrationWarning>
                          · {hydrated ? timeAgo(p.createdAt) : "recently"}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {p.symbol ? (
                          <Link
                            href={`/markets/${p.symbol}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold text-fg transition-colors hover:border-mint/30 hover:text-mint"
                          >
                            ${p.symbol}
                            {market && <span className="font-normal text-faint">· {MARKET_LABEL[market]}</span>}
                          </Link>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-line bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold text-muted">
                            General
                          </span>
                        )}
                        <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize", SENTIMENT_STYLES[p.sentiment])}>
                          {SENTIMENT_ARROW[p.sentiment]} {p.sentiment}
                        </span>
                        {p.id.startsWith("seed-") && (
                          <span className="inline-flex max-w-full items-center rounded-full border border-bronze/30 bg-bronze/10 px-2.5 py-1 text-center text-[10px] leading-snug font-semibold tracking-[0.06em] text-bronze-2 uppercase whitespace-normal break-words sm:tracking-[0.1em]">
                            Illustrative example — not live sentiment
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="mt-3.5 max-w-full break-words text-sm leading-relaxed text-fg/85 whitespace-pre-wrap [overflow-wrap:anywhere]">{p.body}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/[0.05] pt-3.5 text-xs text-muted">
                    <button
                      type="button"
                      onClick={() => toggleLike(p.id)}
                      aria-pressed={Boolean(p.liked)}
                      aria-label={p.liked ? `Unlike post by ${p.author}` : `Like post by ${p.author}`}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold transition-colors",
                        p.liked ? "border-mint/30 bg-mint/10 text-mint" : "border-line bg-white/[0.02] hover:border-mint/25 hover:text-mint",
                      )}
                    >
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill={p.liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                        <path d="M8 13.5S2 10 2 5.8A3.1 3.1 0 0 1 8 4.2a3.1 3.1 0 0 1 6 1.6C14 10 8 13.5 8 13.5z" />
                      </svg>
                      <span className="num">{p.likes}</span>
                    </button>
                    {p.symbol && (
                      <Link href={`/markets/${p.symbol}`} className="inline-flex items-center gap-1.5 font-semibold text-muted transition-colors hover:text-mint">
                        Check the engine&apos;s read <IconArrow className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    <span className="ml-auto hidden text-faint sm:inline">{p.symbol ? "Ticker idea" : "General discussion"}</span>
                  </div>
                </article>
              );
            })}

            {visible.length === 0 && (
              <div className="card p-10 text-center">
                <IconChat className="mx-auto h-7 w-7 text-faint" />
                <p className="mt-3 text-sm font-medium text-fg">Nothing here yet.</p>
                <p className="mt-1 text-xs text-muted">Be the first to share an idea in this channel.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============================ SIDEBAR ============================ */}
      <aside className="w-full max-w-full min-w-0 space-y-5 lg:col-span-4">
        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-6 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <div>
              <p className="label">Engine radar</p>
              <h2 className="mt-1 font-display text-lg font-semibold text-white">Trending on BlackVant</h2>
            </div>
            <IconSparkles className="h-5 w-5 text-mint" />
          </div>
          <div className="mt-4 divide-y divide-white/[0.05]">
            {trending.map((t) => {
              const up = t.changePct >= 0;
              return (
                <Link key={t.symbol} href={`/markets/${t.symbol}`} className="group flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-semibold text-fg group-hover:text-mint">
                      {t.symbol}
                      <span className="rounded border border-line px-1.5 py-px text-[9px] font-semibold tracking-wider text-faint uppercase">
                        {MARKET_LABEL[t.market]}
                      </span>
                    </p>
                    <p className="num mt-0.5 text-xs text-muted">
                      {formatPrice(t.price, t.decimals, t.prefix)}{" "}
                      <span className={up ? "text-mint" : "text-bear"}>{formatPct(t.changePct)}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <SignalBadge signal={t.signal} />
                    <span className="num text-[10px] text-faint">score {t.score > 0 ? "+" : ""}{t.score}</span>
                  </div>
                </Link>
              );
            })}
          </div>
          <Link href="/screener" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-mint transition-colors hover:text-white">
            Open the full screener <IconArrow className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="card w-full max-w-full min-w-0 overflow-hidden p-4 sm:p-6">
          <p className="label">House rules</p>
          <h2 className="mt-1 font-display text-lg font-semibold text-white">Good ideas, shared honestly</h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-muted">
            {[
              "Explain your reasoning — levels and factors beat hype.",
              "No guarantees, no pump talk, no “risk-free” anything.",
              "Disagree with the idea, never attack the person.",
              "Everything here is education, not financial advice.",
            ].map((rule) => (
              <li key={rule} className="flex items-start gap-2.5">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-mint" />
                {rule}
              </li>
            ))}
          </ul>
          <p className="mt-4 inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-line bg-white/[0.02] px-3 py-1.5 text-[10px] leading-snug font-medium text-faint" title="Posts and likes in this community preview are stored locally in your browser in preview mode.">
            <span className="h-1.5 w-1.5 rounded-full bg-muted" aria-hidden="true" />
            Local preview storage · browser only
          </p>
        </div>
      </aside>
    </div>
  );
}
