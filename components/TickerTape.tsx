"use client";

import Link from "next/link";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";
import { cn, formatPct, formatPrice, formatUpdatedTime } from "@/lib/format";
import type { Quote } from "@/lib/types";
import { modeLabel } from "./DataModeBadge";
import { FeedModeLegend } from "./FeedModeLegend";

function TapeGroup({ quotes, clone = false }: { quotes: Quote[]; clone?: boolean }) {
  return (
    <div className="flex shrink-0 items-center" aria-hidden={clone || undefined}>
      {quotes.map((q) => {
        const up = q.changePct >= 0;
        return (
          <Link
            key={`${clone ? "clone-" : "primary-"}${q.symbol}`}
            href={`/markets/${q.symbol}`}
            tabIndex={clone ? -1 : undefined}
            title={`${q.symbol} · ${modeLabel(q.dataMode)}`}
            className="group flex shrink-0 items-center gap-1.5 border-r border-line px-3.5 py-1.5 text-[11px] whitespace-nowrap transition-all duration-200 hover:bg-white/[0.05] sm:gap-2 sm:text-xs"
          >
            <span
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                q.dataMode === "live" ? "bg-mint" : q.dataMode === "delayed" ? "bg-amber" : "bg-muted",
              )}
              aria-hidden="true"
            />
            <span className="font-semibold tracking-wide text-fg group-hover:text-mint">{q.symbol}</span>
            <span className="num text-muted">{formatPrice(q.price, q.decimals, q.prefix)}</span>
            <span className={cn("num font-medium", up ? "text-mint" : "text-bear")}>
              {up ? "▲" : "▼"} {formatPct(q.changePct)}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

export function TickerTape({ quotes }: { quotes: Quote[] }) {
  const { quotes: live, updatedAt } = useLiveQuotes(quotes, 3000);

  if (!live.length) return null;

  return (
    <div className="relative z-40 w-full max-w-full overflow-hidden border-b border-line bg-ink-2/95" aria-label="Market ticker">
      {/* Slim, separate summary rail so the marquee always runs full-width. */}
      <div className="flex min-h-[28px] w-full min-w-0 items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-1 sm:px-6">
        <FeedModeLegend items={live.map((q) => ({ dataMode: q.dataMode, market: q.market }))} />
        {updatedAt > 0 && (
          <span className="shrink-0 text-[10px] leading-none font-medium whitespace-nowrap text-slate-400">
            Updated {formatUpdatedTime(updatedAt)}
          </span>
        )}
      </div>
      <div className="relative w-full max-w-full overflow-hidden" title="BVS market feed">
        <div className="flex w-max animate-marquee">
          <TapeGroup quotes={live} />
          <TapeGroup quotes={live} clone />
        </div>
      </div>
    </div>
  );
}
