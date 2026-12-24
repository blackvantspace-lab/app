"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { cn, formatPct, formatPrice } from "@/lib/format";
import type { Market, SignalType } from "@/lib/types";
import { INSTRUMENTS } from "@/lib/instruments";
import { IconRefreshCw } from "@/components/Icons";

/** One brief engine reading per instrument (GET /api/member/analyze, no symbol). */
interface RadarRow {
  symbol: string;
  name: string;
  market: Market;
  price: number;
  changePct: number;
  decimals: number;
  prefix: string;
  brief?: { signal: SignalType; score: number; confidence: number; rsi: number };
}

interface RadarResponse {
  timeframe?: string;
  updatedAt?: number;
  /** True when the member is below the BVcredit gate — rows carry price only. */
  locked?: boolean;
  authRequired?: boolean;
  unlockCost?: number;
  analyses?: RadarRow[];
}

// Engine thresholds (lib/engine.ts): |score| >= 15 tilts bullish/bearish,
// |score| >= 45 is a strong signal.
const TILT = 15;
const STRONG = 45;

interface TerminalRadarProps {
  activeSymbol: string;
  onSymbolChange: (symbol: string) => void;
  isAuthenticated?: boolean;
}

export function TerminalRadar({ activeSymbol, onSymbolChange, isAuthenticated = false }: TerminalRadarProps) {
  const [rows, setRows] = useState<RadarRow[] | null>(null);
  const [locked, setLocked] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch("/api/member/analyze?tf=1D", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return (await res.json()) as RadarResponse;
      })
      .then((data) => {
        if (data.locked) {
          setLocked(true);
          setAuthRequired(Boolean(data.authRequired));
          setRows(null);
          return;
        }
        if (!Array.isArray(data.analyses) || data.analyses.length === 0) {
          throw new Error("Empty radar payload");
        }
        setLocked(false);
        setRows(data.analyses.filter((r) => r.brief));
      })
      .catch(() => setError("Couldn't load market radar. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !rows && !locked) {
    return (
      <div className="px-3 py-3" role="status" aria-label="Loading market radar">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-1/3 bg-white/[0.06] rounded" />
          <div className="h-10 w-full bg-white/[0.04] rounded" />
          <div className="h-3 w-1/2 bg-white/[0.06] rounded" />
          <div className="h-24 w-full bg-white/[0.04] rounded" />
        </div>
        <p className="mt-3 text-[10px] text-faint">Scanning {INSTRUMENTS.length} instruments on the 1D engine…</p>
      </div>
    );
  }

  // PAYG gate: members below the Analysis Wallet threshold (and guests) get a
  // preview card instead of breadth/signals. The API enforces the gate.
  if (locked) {
    return (
      <div className="px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="label">Market Radar</p>
            <p className="mt-0.5 text-[10px] text-faint">1D engine readings · {INSTRUMENTS.length} instruments</p>
          </div>
        </div>
        <div className="mt-3 rounded-xl border border-line bg-white/[0.02] p-4">
          <span className="rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-gold">
            Preview — unlock with BVcredit
          </span>
          <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
            Market breadth, top gainers/losers and Strong Buy/Sell signals need BVcredit in your BVsmart Analysis
            Wallet (5 BVcredit balance). Price-only preview is shown to locked members.
          </p>
          {isAuthenticated ? (
            <Link
              href="/members/wallet"
              className="btn btn-primary mt-3 inline-flex w-full items-center justify-center !h-9 !py-0 text-xs font-semibold"
            >
              Transfer to Analysis Wallet
            </Link>
          ) : (
            <Link
              href="/login?next=/terminal"
              className="btn btn-primary mt-3 inline-flex w-full items-center justify-center !h-9 !py-0 text-xs font-semibold"
            >
              Sign in to unlock Market Radar
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (error && !rows) {
    return (
      <div className="px-3 py-6 text-center" role="alert">
        <p className="text-xs text-[#ffb3c0]">{error}</p>
        <button type="button" onClick={load} className="btn btn-ghost mt-3 !px-3 !py-1.5 text-[11px]">
          Retry
        </button>
      </div>
    );
  }

  if (!rows) return null;

  const bullish = rows.filter((r) => (r.brief?.score ?? 0) >= TILT);
  const bearish = rows.filter((r) => (r.brief?.score ?? 0) <= -TILT);
  const neutral = rows.length - bullish.length - bearish.length;
  const total = rows.length || 1;

  const gainers = [...rows].sort((a, b) => b.changePct - a.changePct).slice(0, 5);
  const losers = [...rows].sort((a, b) => a.changePct - b.changePct).slice(0, 5);
  const strongBuys = rows
    .filter((r) => r.brief?.signal === "STRONG_BUY" || (r.brief?.score ?? 0) >= STRONG)
    .sort((a, b) => (b.brief?.score ?? 0) - (a.brief?.score ?? 0));
  const strongSells = rows
    .filter((r) => r.brief?.signal === "STRONG_SELL" || (r.brief?.score ?? 0) <= -STRONG)
    .sort((a, b) => (a.brief?.score ?? 0) - (b.brief?.score ?? 0));

  const moverRow = (r: RadarRow) => {
    const isActive = r.symbol === activeSymbol;
    const up = r.changePct >= 0;
    return (
      <button
        key={r.symbol}
        type="button"
        onClick={() => onSymbolChange(r.symbol)}
        aria-current={isActive ? "true" : "false"}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
          isActive ? "bg-gold/10 border border-gold/40" : "hover:bg-white/[0.04]",
        )}
        title={`${r.name} — open in terminal`}
      >
        <span className="font-display text-[11px] font-bold text-fg">{r.symbol}</span>
        <span className="flex items-center gap-2 font-mono text-[10px] tabular-nums">
          <span className="text-muted">{formatPrice(r.price, r.decimals, r.prefix)}</span>
          <span className={cn("w-14 text-right font-semibold", up ? "text-bull" : "text-bear")}>
            {formatPct(r.changePct)}
          </span>
        </span>
      </button>
    );
  };

  const signalRow = (r: RadarRow, strong: boolean) => (
    <button
      key={r.symbol}
      type="button"
      onClick={() => onSymbolChange(r.symbol)}
      aria-current={activeSymbol === r.symbol ? "true" : "false"}
      className={cn(
        "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
        activeSymbol === r.symbol ? "bg-gold/10 border border-gold/40" : "hover:bg-white/[0.04]",
      )}
      title={`${r.name} — ${r.brief?.confidence ?? 0}% confidence`}
    >
      <span className="flex items-center gap-1.5">
        <span className="font-display text-[11px] font-bold text-fg">{r.symbol}</span>
        <span
          className={cn(
            "rounded px-1 py-0.5 text-[8px] font-bold uppercase",
            strong ? "bg-mint/20 text-mint border border-mint/40" : "bg-bear/20 text-bear border border-bear/40",
          )}
        >
          {strong ? "Buy" : "Sell"}
        </span>
      </span>
      <span className="font-mono text-[10px] tabular-nums text-muted">
        score <span className={cn("font-semibold", strong ? "text-bull" : "text-bear")}>{(r.brief?.score ?? 0) > 0 ? "+" : ""}{r.brief?.score ?? 0}</span>
        <span className="pl-1.5 text-faint">{r.brief?.confidence ?? 0}%</span>
      </span>
    </button>
  );

  return (
    <div className="px-3 py-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="label">Market Radar</p>
          <p className="mt-0.5 text-[10px] text-faint">1D engine readings · {rows.length} instruments</p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          aria-label="Refresh market radar"
          title="Refresh radar"
          className="grid h-7 w-7 place-items-center rounded-lg border border-line bg-white/[0.03] text-muted transition hover:text-gold hover:border-gold/30 disabled:opacity-50"
        >
          <IconRefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
        </button>
      </div>

      {/* Market breadth */}
      <div className="mt-3 rounded-lg border border-line bg-white/[0.02] p-2.5">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide">
          <span className="text-bull">Bullish {bullish.length}</span>
          <span className="text-muted">Neutral {neutral}</span>
          <span className="text-bear">Bearish {bearish.length}</span>
        </div>
        <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]" role="img" aria-label={`Breadth: ${bullish.length} bullish, ${neutral} neutral, ${bearish.length} bearish`}>
          <span className="bg-bull/70" style={{ width: `${(bullish.length / total) * 100}%` }} />
          <span className="bg-white/20" style={{ width: `${(neutral / total) * 100}%` }} />
          <span className="bg-bear/70" style={{ width: `${(bearish.length / total) * 100}%` }} />
        </div>
      </div>

      {/* Top gainers / losers */}
      <div className="mt-3 grid grid-cols-1 gap-3">
        <div>
          <p className="label px-2">Top gainers · 24h</p>
          <div className="mt-1 space-y-0.5">{gainers.map(moverRow)}</div>
        </div>
        <div>
          <p className="label px-2">Top losers · 24h</p>
          <div className="mt-1 space-y-0.5">{losers.map(moverRow)}</div>
        </div>
      </div>

      {/* Strong signals */}
      <div className="mt-3">
        <p className="label px-2">Strong buy / sell signals</p>
        {strongBuys.length === 0 && strongSells.length === 0 ? (
          <p className="mt-1.5 px-2 text-[10px] leading-relaxed text-faint">
            No strong signals on the 1D engine right now — scores between −45 and +45 are the neutral zone.
          </p>
        ) : (
          <div className="mt-1 space-y-0.5">
            {strongBuys.map((r) => signalRow(r, true))}
            {strongSells.map((r) => signalRow(r, false))}
          </div>
        )}
      </div>

      <p className="mt-3 px-2 text-[9px] leading-relaxed text-faint">
        Breadth counts engines scoring ≥ +{TILT} (bullish) and ≤ −{TILT} (bearish). Technical output on live,
        delayed or indicative data — not financial advice.
      </p>
    </div>
  );
}