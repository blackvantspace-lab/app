"use client";

import Link from "next/link";
import { useLiveQuotes } from "@/hooks/useLiveQuotes";
import { cn, formatPct, formatPrice } from "@/lib/format";
import type { Quote } from "@/lib/types";

function TapeGroup({ quotes }: { quotes: Quote[] }) {
  return (
    <div className="flex shrink-0 items-center">
      {quotes.map((q) => {
        const up = q.changePct >= 0;
        return (
          <Link
            key={q.symbol}
            href={`/markets/${q.symbol}`}
            className="group flex items-center gap-2 border-r border-line px-4 py-2 text-xs transition-all duration-200 hover:bg-white/[0.05]"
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
  const isLive = live[0]?.source === "live";

  return (
    <div className="relative z-40 border-b border-line bg-ink-2/90">
      <div className="flex items-stretch">
        <div className="relative z-10 hidden shrink-0 items-center gap-2 border-r border-line bg-ink-2 px-4 sm:flex">
          <span className={`h-1.5 w-1.5 rounded-full animate-pulse-dot ${isLive ? "bg-mint" : "bg-amber"}`} />
          <span className="label !text-[10px] !tracking-[0.2em] text-muted" title={isLive ? "Live Data comes from connected market providers." : "Demo Data is simulated for demonstration only."}>{isLive ? "Live Data" : "Demo Data"}</span>
        </div>
        <div className="relative flex-1 overflow-hidden mask-fade-x">
          <div className="flex w-max animate-marquee">
            <TapeGroup quotes={live} />
            <TapeGroup quotes={live} />
          </div>
        </div>
      </div>
    </div>
  );
}
