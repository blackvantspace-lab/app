# BlackVant — AI Market Intelligence

BlackVant is a fintech web app for **forex, crypto and stocks**: a transparent 7-factor signal engine, a multi-market screener, an AI analyst you can question, and a community feed where traders share ideas.

Built with **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4** and **TypeScript**. No chart libraries, no database, no extra runtime dependencies — charts are hand-built SVG and market data is deterministic demo data unless you plug in live providers.

> ⚠️ **Disclaimer:** Everything in BlackVant is technical analysis for education only. It is **not financial advice**, not a recommendation to buy or sell any asset, and past or simulated performance does not predict future results. By default the site runs on **simulated demo data** — prices and signals are generated locally and are not real market quotes.

---

## Features

| Area | What it does |
| --- | --- |
| **Landing page** (`/`) | Hero with a live dashboard preview, ticker tape, platform breakdown, how-it-works, market preview, AI analyst mock-up and community highlights. |
| **Markets** (`/markets`) | 22 instruments across forex (incl. gold), crypto and stocks with live-ticking prices, sparklines, daily % change, 1D signal badge and score. Filter by market, search, sort. |
| **Analysis** (`/markets/[symbol]`) | Candlestick chart with EMA20/EMA50, volume, timeframes (`1H`, `4H`, `1D`), composite score gauge, confidence, 7-factor explainability, indicator dashboard, support/resistance/pivot levels and an ATR-based illustrative trade plan. |
| **Screener** (`/screener`) | Rank every instrument by score, filter by market / signal / minimum confidence, sort any column. |
| **AI Analyst** (`/ai`) | Chat interface grounded in the engine's output. Answers single-instrument questions, comparisons and market-wide scans. Uses a built-in rules engine by default, or an OpenAI-compatible LLM when a key is configured. |
| **Community** (`/community`) | Share ideas with an optional ticker and a bullish/bearish/neutral bias, filter by market, sort by latest or most liked. Posts and likes are saved in `localStorage` (demo). |
| **REST API** | `/api/market`, `/api/analyze`, `/api/ai` — see below. |

### The signal engine (`lib/engine.ts`)

Each instrument is scored from closed candles across **seven weighted factors**, each normalised to `−1 … +1`:

| Factor | Weight |
| --- | --- |
| Trend — EMA stack & price vs EMA50 | 27% |
| MACD momentum | 20% |
| RSI pressure | 16% |
| Price structure (20-bar breakout / breakdown) | 12% |
| Stochastic | 11% |
| Bollinger bands (%B) | 8% |
| Volume confirmation | 6% |

The weighted sum becomes a composite score from **−100 to +100**:

| Score | Signal |
| --- | --- |
| ≥ +45 | Strong Buy |
| ≥ +15 | Buy |
| > −15 | Neutral |
| > −45 | Sell |
| ≤ −45 | Strong Sell |

Confidence reflects how strongly the factors agree (not the probability of profit). An ATR(14)-based plan suggests an illustrative entry, stop and two targets — it is a teaching aid, not an order.

---

## Quick start

Requirements: **Node.js 20.9+** (developed on Node 26) and npm.

```bash
cd blackvant
npm install
npm run dev
```

Open <http://localhost:3000>.

Production build:

```bash
npm run build
npm run start
```

No environment variables are needed — everything works out of the box in demo mode.

---

## Configuration

Copy `.env.example` to `.env.local` and fill in only what you need:

| Variable | Purpose |
| --- | --- |
| `DATA_MODE` | `demo` (default) or `live`. In live mode each market uses its provider when configured and silently falls back to demo data for that market if a key is missing or a request fails. |
| `BINANCE_BASE_URL` | Crypto provider base URL. Defaults to `https://api.binance.com` (public REST, no key needed). |
| `TWELVE_DATA_API_KEY` | Forex + XAUUSD daily candles from [Twelve Data](https://twelvedata.com) (free tier available). |
| `FINNHUB_API_KEY` | Stock quotes and daily candles from [Finnhub](https://finnhub.io) (free tier available). |
| `OPENAI_API_KEY` | Optional. Enables the LLM path for the AI Analyst. |
| `AI_BASE_URL` | OpenAI-compatible base URL. Defaults to `https://api.openai.com/v1`. |
| `AI_MODEL` | Chat model name. Defaults to `gpt-4o-mini`. |

Every quote carries a `source` field (`"demo"` or `"live"`) so the UI can always tell you where the numbers came from.

> **Demo data** is generated deterministically per instrument and timeframe (seeded random walk anchored to a realistic base price), so the site looks the same on every reload and never drifts. Client-side price ticks are simulated jitter on top of the last price.

---

## REST API

All endpoints are dynamic (`force-dynamic`) and return JSON.

### `GET /api/market`

| Query | Result |
| --- | --- |
| *(none)* | `{ mode, updatedAt, quotes: Quote[] }` for all instruments |
| `?market=forex\|crypto\|stocks` | Quotes for one market |
| `?view=rows` | `{ mode, updatedAt, rows: MarketRow[] }` — quote + 40-day sparkline + 1D AI brief |

### `GET /api/analyze`

| Query | Result |
| --- | --- |
| *(none)* | `{ timeframe, updatedAt, analyses: [...] }` — brief analysis for every instrument at `tf` (default `1D`) |
| `?symbol=BTCUSD&tf=4H` | Full analysis: `brief`, `summary`, `reasons`, `indicators`, `levels`, `plan`, `candles`, `overlays`, `source` |
| `?symbol=BTCUSD&light=1` | Brief + plan + levels only (no candles) |

Timeframes: `1H`, `4H`, `1D`. Unknown symbols return `404`; invalid timeframes return `400`.

### `POST /api/ai`

```bash
curl -X POST http://localhost:3000/api/ai \
  -H "content-type: application/json" \
  -d '{"message":"Compare EURUSD and BTCUSD"}'
```

```json
{ "reply": "…", "engine": "rules" }
```

`message` is required (max 1000 characters). `engine` is `"llm"` when `OPENAI_API_KEY` is set and the model call succeeds, otherwise `"rules"`. The LLM prompt is always grounded in the engine's computed output, and the request falls back to the rules engine on any error.

---

## Project structure

```
app/
  page.tsx                 Landing page
  layout.tsx               Fonts, metadata, navbar, ticker tape, footer
  globals.css              Theme tokens, component classes, animations
  markets/page.tsx         Market explorer
  markets/[symbol]/page.tsx  Analysis page (server) → AnalysisView (client)
  screener/page.tsx        Screener
  ai/page.tsx              AI Analyst
  community/page.tsx       Community feed
  api/market/route.ts      GET quotes / rows
  api/analyze/route.ts     GET analysis
  api/ai/route.ts          POST AI analyst
  not-found.tsx            Custom 404
components/                UI: Navbar, TickerTape, CandleChart, HeroDashboard, AnalysisView, ScreenerView, MarketsExplorer, AiChat, CommunityView, …
hooks/useLiveQuotes.ts     Client-side price ticking with simulated drift
lib/
  instruments.ts           22 instruments, aliases, timeframes
  indicators.ts            SMA, EMA, RSI, MACD, Bollinger, ATR, Stochastic
  engine.ts                Scoring model, trade plan, reasoning, overlays
  demo.ts                  Seeded demo candles and quotes
  providers.ts             Data layer: live providers, TTL cache, demo fallback
  ai.ts                    Rules-based analyst + optional LLM path
  format.ts, types.ts      Formatting helpers and shared types
```

---

## Brand

The BlackVant mark is a faceted, front-facing **dragon crest** whose two horns form a subtle “V”. The bright mint tile carries a dark ink crest so it stays legible from a 16 px favicon up to large display sizes.

| Asset | Where |
| --- | --- |
| Live navbar / footer logo | `components/Logo.tsx` + `components/DragonMark.tsx` |
| Favicon and iOS icon | `app/icon.svg`, `app/apple-icon.svg` |
| Primary tile (mint tile, dark crest) | `public/brand/blackvant-icon.svg` |
| Dark tile (obsidian tile, mint crest) | `public/brand/blackvant-icon-dark.svg` |
| Crest on transparent background | `public/brand/blackvant-mark.svg` |
| Single-colour crest (for dark / photo backgrounds) | `public/brand/blackvant-mark-mono.svg` |
| Horizontal lockup (tile + wordmark) | `public/brand/blackvant-lockup.svg` |

**Palette:** Mint `#3DFFA2` · Mint light `#7DFFC2` · Mint deep `#12D98A` · Ink crest `#04140C` · Obsidian `#0B1119` · Night `#04060A`.

**Usage:** keep clear space around the tile of at least one quarter of its width, don’t stretch, rotate, outline or recolour the mark, and don’t place the dark crest on a dark background (use `blackvant-mark.svg` or the dark tile instead). Minimum size: 16 px for the tile, about 120 px wide for the lockup. To reuse the crest in code, import `DragonMark` and pick `tone="ink"` or `tone="mint"`.

---

## Customising

- **Add an instrument:** append an entry to `INSTRUMENTS` in `lib/instruments.ts` (symbol, name, market, base price, decimals, volatility, trend, liquidity, aliases). It appears everywhere automatically.
- **Tune the engine:** weights live in the `factors` array in `lib/engine.ts`; signal thresholds are in `signalFromScore`.
- **Use real data:** set `DATA_MODE=live` and add your provider keys. Live requests are cached in-memory with a short TTL and fall back to demo per market on failure.
- **Make the community shared:** `components/CommunityView.tsx` currently persists to `localStorage`. Replace the load/save effects with calls to your own API route or a hosted database (Supabase, Firebase, Postgres) to sync posts across visitors.

---

## Deploying to `blackvant.space`

### Vercel (recommended)

1. Push this folder to a GitHub/GitLab repository.
2. In [Vercel](https://vercel.com), **Add New → Project** and import the repo. The Next.js preset needs no build tweaks.
3. Add environment variables (e.g. `DATA_MODE=live`, `TWELVE_DATA_API_KEY`, `FINNHUB_API_KEY`, `OPENAI_API_KEY`, `AI_MODEL`) under **Settings → Environment Variables**.
4. Deploy, then add `blackvant.space` (and `www.blackvant.space`) under **Settings → Domains** and follow Vercel's DNS instructions at your registrar (A record `76.76.21.21` or the CNAME Vercel shows).

### Any Node host / VPS

```bash
npm ci
npm run build
npm run start        # listens on :3000 by default — put Nginx/Caddy in front for TLS
```

Set `PORT` if your host requires a different port, and configure your reverse proxy to forward `blackvant.space` to it.

---

## Notes & limitations

- Demo mode prices, candles, signals and community posts are simulated; nothing is fetched from real exchanges unless `DATA_MODE=live` with provider keys.
- Live forex daily candles via Twelve Data and stock data via Finnhub are subject to your plan's rate limits; the in-memory cache reduces calls.
- Community posts are stored only in the browser used to create them — there is no shared moderation or accounts yet.
- No automated test suite is included; verify changes with `npx tsc --noEmit` and `npm run build`.
