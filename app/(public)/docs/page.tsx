import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "API Documentation",
  description:
    "Public API reference for BlackVant market quotes, history, search and analysis endpoints with white-labelled feed status fields.",
  alternates: { canonical: "/docs" },
};

export default function DocsPage() {
  return (
    <LegalPage
      eyebrow="Developers"
      title="API Documentation"
      intro="BlackVant exposes read-only market and analysis endpoints for integrations. Public API routes are white-labelled and marked noindex; authentication and member endpoints are private."
      updated="December 22, 2026"
    >
      <LegalSection title="Response conventions">
        <p>
          Every quote, history and analysis response includes a clear data mode:{" "}
          <code className="num text-xs text-fg/85">live</code>,{" "}
          <code className="num text-xs text-fg/85">delayed</code> or{" "}
          <code className="num text-xs text-fg/85">demo</code>. Public responses use neutral feed labels such as{" "}
          <code className="num text-xs text-fg/85">BVS Live Feed</code>,{" "}
          <code className="num text-xs text-fg/85">BVS Delayed Feed</code> or{" "}
          <code className="num text-xs text-fg/85">BVS Indicative Feed</code>. Responses may be cached briefly at the edge.
        </p>
      </LegalSection>

      <LegalSection title="Market endpoints">
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-white/[0.02] p-4">
            <p className="break-all font-mono text-xs text-mint">GET /api/market/quote?symbols=BTCUSD,EURUSD,AAPL</p>
            <p className="mt-2 text-sm text-muted">
              Latest quotes with <code className="num text-xs">symbol</code>, <code className="num text-xs">price</code>,{" "}
              <code className="num text-xs">changePct</code>, <code className="num text-xs">dataMode</code>, neutral{" "}
              <code className="num text-xs">source</code> and <code className="num text-xs">updatedAt</code>.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-white/[0.02] p-4">
            <p className="break-all font-mono text-xs text-mint">GET /api/market/history?symbol=BTCUSD&amp;timeframe=1D&amp;limit=260</p>
            <p className="mt-2 text-sm text-muted">
              OHLCV candles for supported timeframes (<code className="num text-xs">1H</code>,{" "}
              <code className="num text-xs">4H</code>, <code className="num text-xs">1D</code>) with{" "}
              <code className="num text-xs">dataMode</code>, <code className="num text-xs">feed</code> and neutral source
              labels.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-white/[0.02] p-4">
            <p className="break-all font-mono text-xs text-mint">GET /api/market/search?q=btc</p>
            <p className="mt-2 text-sm text-muted">
              Search the 22 supported instruments across forex, crypto and US stocks/ETFs.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-white/[0.02] p-4">
            <p className="break-all font-mono text-xs text-mint">GET /api/analyze?symbol=BTCUSD&amp;tf=1D</p>
            <p className="mt-2 text-sm text-muted">
              Full 7-factor analysis: signal, score, confidence, indicator rows, ATR-based illustrative levels and plain
              English reasoning.
            </p>
          </div>
        </div>
      </LegalSection>

      <LegalSection title="Example response">
        <pre className="overflow-x-auto rounded-xl border border-line bg-[#030405] p-4 text-xs leading-relaxed text-fg/85">
{`{
  "dataMode": "delayed",
  "feed": "delayed",
  "source": "BVS Multi-Feed",
  "quotes": [
    {
      "symbol": "BTCUSD",
      "dataMode": "live",
      "source": "BVS Live Feed",
      "price": 97250.00,
      "updatedAt": 1797946197426
    }
  ]
}`}
        </pre>
        <p className="text-xs text-faint">
          Values above are illustrative placeholders showing the response shape. Fetch the endpoint for current data.
        </p>
      </LegalSection>

      <LegalSection title="Indexing and access">
        <p>
          All <code className="num text-xs">/api/*</code> routes send{" "}
          <code className="num text-xs">X-Robots-Tag: noindex, nofollow</code> and are disallowed in{" "}
          <Link href="/robots.txt" className="text-mint hover:underline">
            robots.txt
          </Link>
          . Member, wallet, affiliate and admin routes are private and are not part of this public reference.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
