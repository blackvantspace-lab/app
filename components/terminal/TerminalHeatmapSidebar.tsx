"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cn, changeColorClass, formatPct, formatPrice } from "@/lib/format";
import { INSTRUMENTS, INSTRUMENT_COUNTS } from "@/lib/instruments";
import type { Market, Quote } from "@/lib/types";
import { SymbolBadge, ChangeLegend, symbolBadgeLabel } from "@/components/SymbolBadge";
import { IconChart, IconSparkles } from "@/components/Icons";

interface TerminalHeatmapSidebarProps {
  activeSymbol: string;
  onSymbolChange: (symbol: string) => void;
  quotes: Quote[];
  isAuthenticated: boolean;
  mainCredits: number;
  analysisCredits: number;
}

type AssetFilter = "all" | Market;
type SortMode = "default" | "movers";

const C_EMERALD = "#10b981";
const C_ROSE = "#f43f5e";

export function TerminalHeatmapSidebar({
  activeSymbol,
  onSymbolChange,
  quotes,
  isAuthenticated,
  mainCredits,
  analysisCredits,
}: TerminalHeatmapSidebarProps) {
  const [viewMode, setViewMode] = useState<"list" | "heatmap">("list");
  const [assetFilter, setAssetFilter] = useState<AssetFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("default");
  const [search, setSearch] = useState("");

  const quoteMap = useMemo(() => new Map(quotes.map((q) => [q.symbol, q])), [quotes]);

  const pairLabel = (symbol: string) => {
    const s = symbol.toUpperCase();
    return /^[A-Z]{6}$/.test(s) ? `${s.slice(0, 3)}/${s.slice(3)}` : s;
  };

  const visible = useMemo(() => {
    let list = INSTRUMENTS;
    if (assetFilter !== "all") {
      list = list.filter((i) => i.market === assetFilter);
    }
    if (search.trim()) {
      const s = search.trim().toUpperCase();
      list = list.filter((i) => i.symbol.includes(s) || i.name.toUpperCase().includes(s));
    }
    if (sortMode === "movers") {
      list = [...list].sort((a, b) => {
        const qa = quoteMap.get(a.symbol);
        const qb = quoteMap.get(b.symbol);
        const ca = qa?.changePct ?? 0;
        const cb = qb?.changePct ?? 0;
        return Math.abs(cb) - Math.abs(ca);
      });
    }
    return list;
  }, [assetFilter, search, sortMode, quotes, quoteMap]);

  const FILTERS: Array<{ id: AssetFilter; label: string }> = [
    { id: "all", label: `All ${INSTRUMENTS.length}` },
    { id: "forex", label: `FX ${INSTRUMENT_COUNTS.forex}` },
    { id: "crypto", label: `Crypto ${INSTRUMENT_COUNTS.crypto}` },
    { id: "stocks", label: `Stocks ${INSTRUMENT_COUNTS.stocks}` },
  ];

  const fmtPct = (p: number | undefined) =>
    p == null ? "—" : (p > 0 ? "+" : "") + p.toFixed(2) + "%";

  const tileTint = (changePct: number) => {
    const a = Math.abs(changePct);
    const isUp = changePct >= 0;
    if (a >= 2.5) {
      return isUp ? "bg-emerald-500/25 text-emerald-400" : "bg-rose-500/25 text-rose-400";
    }
    if (a >= 1.0) {
      return isUp ? "bg-emerald-500/12 text-emerald-300" : "bg-rose-500/12 text-rose-300";
    }
    if (a > 0) {
      return isUp ? "bg-emerald-500/6 text-emerald-200" : "bg-rose-500/6 text-rose-200";
    }
    return "bg-white/[0.02] text-muted";
  };

  const sparkPath = (symbol: string) => {
    const q = quoteMap.get(symbol);
    if (!q || !q.changePct) return "";
    const cp = q.changePct;
    const base = 50;
    const swing = Math.min(Math.abs(cp) * 12, 24);
    const dir = cp >= 0 ? 1 : -1;
    const pts: string[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const wave = Math.sin((t * Math.PI * 2) / 3) * swing * dir;
      pts.push(`${20 + i * 10},${base + wave}`);
    }
    return pts.join(" ");
  };

  return (
    <aside className="flex h-full w-[250px] max-w-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-line bg-[#0A0C10]" aria-label="Watchlist sidebar">
      <div className="flex flex-col items-start gap-1 px-3 py-3 border-b border-line bg-[#0A0C10]">
        <div className="flex w-full items-center gap-1" aria-label="Terminal navigation">
          <span aria-current="page" className="relative flex items-center gap-1.5 rounded-lg border border-gold/30 bg-gold/15 px-2.5 py-1.5 text-xs font-semibold text-gold">
            <IconChart className="h-4 w-4 shrink-0" />
            <span>Trading</span>
            <span className="absolute right-1 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-gold" />
          </span>
          <Link href="/members/analysis" title="BVsmart Analysis — PAYG AI Analyst (5 BVcredit per message)" className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-white/[0.04] hover:text-fg">
            <IconSparkles className="h-4 w-4 shrink-0" />
            <span>BVsmart Analysis</span>
          </Link>
        </div>

        <Link href={isAuthenticated ? "/members/wallet" : "/login?next=/members/wallet"} title={isAuthenticated ? "Open Wallet & Transfers" : "Sign in to view your wallets"} className="mt-1 flex w-full items-center justify-between gap-2 rounded-lg border border-line bg-white/[0.02] px-2.5 py-2 transition-colors hover:bg-white/[0.05]">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Wallets</span>
          {isAuthenticated ? (
            <span className="font-mono text-[10px] tabular-nums text-faint">
              Main <span className="font-semibold text-gold">{mainCredits.toFixed(0)}</span>
              <span className="px-1 text-line">·</span>
              Analysis <span className="font-semibold text-mint">{analysisCredits.toFixed(0)}</span>
              <span className="pl-0.5">BVC</span>
            </span>
          ) : (
            <span className="text-[10px] font-semibold text-gold">Sign in</span>
          )}
        </Link>

        <div className="flex items-center gap-1 mt-3">
          <button type="button" role="tab" aria-selected={viewMode === "list"} onClick={() => setViewMode("list")} className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", viewMode === "list" ? "bg-white/[0.08] border border-white/[0.10] text-fg" : "bg-white/[0.03] text-muted hover:text-fg hover:bg-white/[0.05]")}>
            List
          </button>
          <button type="button" role="tab" aria-selected={viewMode === "heatmap"} onClick={() => setViewMode("heatmap")} className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", viewMode === "heatmap" ? "bg-white/[0.08] border border-white/[0.10] text-fg" : "bg-white/[0.03] text-muted hover:text-fg hover:bg-white/[0.05]")}>
            Heatmap
          </button>
        </div>
      </div>

      <div className="border-b border-line bg-[#0A0C10] pb-2">
        <div className="flex flex-col gap-2 px-3 py-2">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
            <div className="flex items-center gap-1">
              <span className="font-display text-sm font-bold text-fg uppercase tracking-wide">Watchlist</span>
              <span className="text-[10px] text-muted">{visible.length}/{INSTRUMENTS.length}</span>
            </div>
            <div className="relative w-full sm:w-48">
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search symbol…" className="block w-full rounded border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-[10px] font-mono text-fg placeholder:text-fg/50 outline-none focus:border-emerald-500/50 focus:bg-white/[0.05]" />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-muted font-semibold uppercase tracking-[0.12em]">Sort</span>
            <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] overflow-hidden">
              <button type="button" onClick={() => setSortMode("default")} className={cn("px-2.5 py-1 text-[10px] font-semibold transition-colors", sortMode === "default" ? "bg-white/[0.08] border-r border-white/[0.05] text-fg" : "text-muted hover:text-fg")}>Default</button>
              <button type="button" onClick={() => setSortMode("movers")} className={cn("px-2.5 py-1 text-[10px] font-semibold transition-colors", sortMode === "movers" ? "bg-white/[0.08] border-r border-white/[0.05] text-fg" : "text-muted hover:text-fg")}>Top Movers</button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 px-3 pb-1.5">
            <ChangeLegend />
          </div>
          <div className="flex items-center gap-1 px-2 pb-2" role="tablist" aria-label="Asset class filter">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" role="tab" aria-selected={assetFilter === f.id} onClick={() => setAssetFilter(f.id)} className={cn("rounded-md px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap", assetFilter === f.id ? "bg-gold/15 text-gold border border-gold/30" : "text-muted hover:text-fg hover:bg-white/[0.04]")}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {viewMode === "list" ? (
          <div className="divide-y divide-line/50 px-2">
            {visible.map((inst) => {
              const q = quoteMap.get(inst.symbol);
              const changePct = q ? q.changePct : 0;
              const isActive = inst.symbol === activeSymbol;
              const isBull = changePct >= 0;

              return (
                <button key={inst.symbol} type="button" onClick={() => onSymbolChange(inst.symbol)} className={cn("flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg transition-all duration-150", isActive ? "bg-gold/15 border border-gold/40 shadow-[0_0_8px_rgba(240,185,11,0.15)]" : "border-transparent hover:bg-white/[0.03] hover:border-white/5")} aria-current={isActive ? "true" : "false"} aria-label={`${inst.symbol}: ${fmtPct(changePct)}`} title={`${inst.name} — ${inst.symbol} — ${fmtPct(changePct)}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <svg className="h-5 w-12 shrink-0" viewBox="0 0 70 24" fill="none" aria-hidden="true">
                      <path d={sparkPath(inst.symbol)} stroke={isBull ? C_EMERALD : C_ROSE} strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="min-w-0">
                      <span className="block truncate font-semibold text-fg">{inst.symbol}</span>
                      <span className="block text-[9px] text-muted uppercase tracking-[0.08em]">{inst.market}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <span className="num font-mono text-[11px] font-semibold text-fg">{formatPrice(q?.price ?? inst.base, inst.decimals, inst.prefix)}</span>
                    <span className={cn("num text-[9px] font-medium", changePct < 0 ? "text-[#ff8a9a]" : changeColorClass(changePct))}>
                      {changePct > 0 ? "+" : ""}{changePct.toFixed(2)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1 p-2">
            {visible.map((inst) => {
              const q = quoteMap.get(inst.symbol);
              const changePct = q ? q.changePct : 0;
              const isActive = inst.symbol === activeSymbol;

              return (
                <button key={inst.symbol} type="button" onClick={() => onSymbolChange(inst.symbol)} className={cn("flex flex-col items-center gap-1 px-1 py-1.5 rounded-lg transition-all duration-150", isActive ? "border-gold border-gold/40 bg-gold/5 shadow-[0_0_8px_rgba(240,185,11,0.15)]" : cn("border-transparent hover:bg-white/[0.06]", tileTint(changePct)))} aria-current={isActive ? "true" : "false"} aria-label={`${pairLabel(inst.symbol)}: ${fmtPct(changePct)}`} title={`${pairLabel(inst.symbol)} — ${fmtPct(changePct)}`}>
                  <div className="absolute bottom-0 left-0 h-[2px] w-full rounded-b-lg" style={{ background: `linear-gradient(to right, ${changePct >= 0 ? C_EMERALD : C_ROSE}, transparent)`, width: `${Math.min(Math.abs(changePct) * 20, 100)}%`, opacity: changePct !== 0 ? 0.9 : 0.3 }} />
                  <SymbolBadge symbol={inst.symbol} market={inst.market} size="sm" />
                  <span className={cn("font-mono tabular-nums text-[10px] font-semibold", changePct < 0 ? "text-[#ff8a9a]" : changeColorClass(changePct))}>
                    {changePct > 0 ? "+" : ""}{changePct.toFixed(1)}%
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
