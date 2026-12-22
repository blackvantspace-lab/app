"use client";

import Link from "next/link";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";
import { cn, formatPct, formatPrice } from "@/lib/format";
import type { DataMode, Quote } from "@/lib/types";
import { DataModeBadge, formatSourceLabel } from "./DataModeBadge";

function TapeGroup({ quotes }: { quotes: Quote[] }) {
  return (
    <div className="flex shrink-0 items-center">
      {quotes.map((q) => {
        const up = q.changePct >= 0;
        return (
          <Link
            key={q.symbol}
            href={`/markets/${q.symbol}`}
            className="group flex shrink-0 items-center gap-2 border-r border-line px-4 py-2 text-xs whitespace-nowrap transition-all duration-200 hover:bg-white/[0.05]"
          >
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
  const { quotes: live } = useLiveQuotes(quotes, 3000);

  if (!live.length) return null;
  const modes = (["live", "delayed", "demo"] as DataMode[]).filter((m) => live.some((q) => q.dataMode === m));
  const sourceSummary = modes
    .map((mode) => {
      const source = live.find((q) => q.dataMode === mode)?.source;
      const label = mode === "live" ? "LIVE DATA" : mode === "delayed" ? "DELAYED" : "DEMO DATA";
      return source ? `${label} · ${formatSourceLabel(source)}` : label;
    })
    .join(" · ");

  return (
    <div className="relative z-40 border-b border-line bg-ink-2/95" aria-label="Market ticker">
      {/* Slim, separate summary rail so the marquee always runs full-width. */}
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 border-b border-white/[0.06] px-4 py-1.5 sm:px-6">
        {modes.map((mode) => (
          <DataModeBadge
            key={mode}
            mode={mode}
            source={live.find((q) => q.dataMode === mode)?.source}
            compact
          />
        ))}
      </div>
      <div className="relative w-full overflow-hidden py-0.5" title={sourceSummary}>
        <div className="flex w-max animate-marquee">
          <TapeGroup quotes={live} />
          <TapeGroup quotes={live} />
        </div>
      </div>
    </div>
  );
}
