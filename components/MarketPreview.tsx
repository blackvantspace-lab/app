"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";
import { cn, formatPct, formatPrice, formatUpdatedTime, MARKET_LABEL } from "@/lib/format";
import type { Market, MarketRow } from "@/lib/types";
import { summarizeDataModes } from "@/lib/market/public";
import { DataModeBadge } from "./DataModeBadge";
import { SignalBadge } from "./SignalBadge";
import { Sparkline } from "./Sparkline";

const TABS: Array<{ key: Market | "all"; label: string }> = [
  { key: "all", label: "All markets" },
  { key: "forex", label: "Forex" },
  { key: "crypto", label: "Crypto" },
  { key: "stocks", label: "Stocks" },
];

export function MarketPreview({ rows, limit = 6 }: { rows: MarketRow[]; limit?: number }) {
  const [tab, setTab] = useState<Market | "all">("all");
  const initialQuotes = useMemo(() => rows.map((r) => r.quote), [rows]);
  const { quotes, updatedAt } = useLiveQuotes(initialQuotes, 2800);
  const liveMap = useMemo(() => new Map(quotes.map((q) => [q.symbol, q])), [quotes]);
  const summaryMode = summarizeDataModes(quotes.map((q) => q.dataMode));

  // On "All markets" show a balanced mix (forex, crypto, stocks) instead of the first N rows.
  const visible = useMemo(() => {
    const pool = rows.filter((r) => tab === "all" || r.quote.market === tab);
    if (tab !== "all") return pool.slice(0, limit);
    const groups = (["forex", "crypto", "stocks"] as Market[]).map((m) => pool.filter((r) => r.quote.market === m));
    const out: MarketRow[] = [];
    for (let i = 0; out.length < limit; i++) {
      let added = false;
      for (const g of groups) {
        if (g[i]) {
          out.push(g[i]);
          added = true;
          if (out.length >= limit) break;
        }
      }
      if (!added) break;
    }
    return out;
  }, [rows, tab, limit]);

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter markets">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                tab === t.key ? "bg-mint text-ink" : "border border-line bg-white/[0.02] text-muted hover:text-fg",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
          <DataModeBadge mode={summaryMode} compact />
          {updatedAt > 0 && <span>Updated {formatUpdatedTime(updatedAt)}</span>}
          <span>· 1D signals</span>
        </span>
      </div>

      {/* column headers */}
      <div className="hidden grid-cols-12 gap-3 border-b border-line px-5 py-2.5 text-[10px] font-semibold tracking-[0.16em] text-faint uppercase sm:grid">
        <span className="col-span-4">Instrument</span>
        <span className="col-span-2 text-right">Price</span>
        <span className="col-span-2 text-right">24h</span>
        <span className="col-span-2 text-center">Trend</span>
        <span className="col-span-2 text-right">AI signal</span>
      </div>

      <div className="divide-y divide-white/[0.05]">
        {visible.map((row) => {
          const q = liveMap.get(row.quote.symbol) ?? row.quote;
          const up = q.changePct >= 0;
          return (
            <Link
              key={row.quote.symbol}
              href={`/markets/${row.quote.symbol}`}
              className="group grid grid-cols-12 items-center gap-3 px-4 py-3.5 transition-all duration-200 hover:bg-white/[0.04] hover:shadow-[inset_2px_0_0_rgba(0, 229, 204,0.7)] sm:px-5"
            >
              <div className="col-span-6 flex items-center gap-3 sm:col-span-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-white/[0.03] text-[11px] font-bold text-fg transition-colors group-hover:border-mint/30 group-hover:text-mint">
                  {q.symbol.slice(0, 2)}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-fg group-hover:text-mint">{q.symbol}</span>
                    <span className="hidden rounded border border-line px-1.5 py-px text-[9px] font-semibold tracking-wider text-faint uppercase md:inline">
                      {MARKET_LABEL[q.market]}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{q.name}</span>
                  <span className="mt-1 inline-flex">
                    <DataModeBadge mode={q.dataMode} compact />
                  </span>
                </span>
              </div>
              <div className="col-span-3 text-right sm:col-span-2">
                <p className="num text-sm font-medium text-fg">{formatPrice(q.price, q.decimals, q.prefix)}</p>
              </div>
              <div className={cn("num col-span-3 text-right text-sm font-semibold sm:col-span-2", up ? "text-mint" : "text-bear")}>
                {formatPct(q.changePct)}
              </div>
              <div className="col-span-2 hidden justify-center sm:flex">
                <Sparkline data={row.spark} width={104} height={32} autoColor />
              </div>
              <div className="col-span-3 hidden justify-end sm:col-span-2 sm:flex">
                <SignalBadge signal={row.brief.signal} />
              </div>
            </Link>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-line px-5 py-3.5">
        <span className="text-xs text-faint">Signals are generated by the BlackVant 7-factor engine on the 1D timeframe.</span>
        <Link href="/markets" className="shrink-0 text-xs font-semibold text-mint hover:text-white">
          View all 22 →
        </Link>
      </div>
    </div>
  );
}
