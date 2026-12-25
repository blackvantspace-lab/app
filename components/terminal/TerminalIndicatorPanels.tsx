"use client";

import { useEffect, useState } from "react";
import { cn, formatPrice, formatCompact } from "@/lib/format";
import { atr, macd, rsi, sma, valueAt } from "@/lib/indicators";
import type { Candle } from "@/lib/types";
import { useTerminalState } from "@/hooks/useTerminalState";

const W = 800;

const DATE_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
const TIME_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

const C_GRID = "rgba(255,255,255,0.04)";
const C_DIVIDER = "#1e293b";
const C_TEXT_MUTED = "#7d8895";
const C_BULL = "#00e5cc";   // cyan / mint
const C_BEAR = "#ff5c7a";   // amber / red
const C_AMBER = "#e2c07d";  // gold
const C_EMERALD = "#10b981"; // emerald
const C_VIOLET = "#8b7bff"; // violet

interface TerminalIndicatorPanelsProps {
  candles: Candle[];
  /** Shared hover candle index (synced with main chart crosshair). */
  hover: number | null;
  /** Number of candles (== candles.length). */
  n: number;
  /** Left padding (must match main chart). */
  padL: number;
  /** Right padding (must match main chart). */
  padR: number;
  /** Pixels per candle (must match main chart). */
  step: number;
  /** X position for candle index (must match main chart). */
  x: (i: number) => number;
  decimals: number;
  prefix?: string;
  /** Whether to use compact mobile heights. */
  isMobile?: boolean;
  /** When true, render panels blurred with a lock overlay CTA instead of live values. */
  isLocked?: boolean;
  /** BVcredit cost of unlocking indicators. */
  unlockCost?: number;
  /** Timestamp (ms) when the indicator unlock became active, for remaining-time display. */
  unlockedAt?: number;
}

interface PanelGeo {
  padT: number;
  padB: number;
  h: number;
  y: (v: number) => number;
  min: number;
  max: number;
  range: number;
  grid: number[];
}

function panelGeo(values: number[], padT: number, padB: number, h: number): PanelGeo {
  const finite = values.filter((v) => v != null && Number.isFinite(v));
  const min = finite.length ? Math.min(...finite) : 0;
  const max = finite.length ? Math.max(...finite) : 1;
  const pad = (max - min) * 0.15 || max * 0.1 || 1;
  const lo = min - pad;
  const hi = max + pad;
  const range = hi - lo || 1;
  const y = (v: number) => padT + (1 - (v - lo) / range) * h;
  const grid = Array.from({ length: 4 }, (_, k) => lo + (range * (k + 1)) / 5);
  return { padT, padB, h, y, min: lo, max: hi, range, grid };
}

/** 90th percentile of values — avoids a single spike flattening all other bars. */
function p90Max(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.floor(sorted.length * 0.9);
  return Math.max(sorted[idx] ?? 1, 1);
}

const PANEL_IDS = ["volume", "rsi", "macd", "atr"] as const;
type PanelId = (typeof PANEL_IDS)[number];

const PANEL_LABELS: Record<PanelId, { label: string; color: string }> = {
  volume: { label: "VOLUME", color: C_AMBER },
  rsi: { label: "RSI (14)", color: C_EMERALD },
  macd: { label: "MACD (12,26,9)", color: C_VIOLET },
  atr: { label: "ATR (14)", color: C_VIOLET },
};

export function TerminalIndicatorPanels({
  candles,
  hover,
  n,
  padL,
  padR,
  step,
  x,
  decimals,
  prefix = "",
  isMobile = false,
  isLocked = false,
  unlockCost = 5,
  unlockedAt,
}: TerminalIndicatorPanelsProps) {
  const [unlockedState, setUnlockedState] = useState<{
    active: boolean;
    remainingMs: number;
  }>({
    active: !isLocked,
    remainingMs: 0,
  });

  // Track unlock remaining time (24h window)
  useEffect(() => {
    if (!isLocked && unlockedAt) {
      const windowMs = 24 * 60 * 60 * 1000;
      const remaining = unlockedAt + windowMs - Date.now();
      setUnlockedState({
        active: remaining > 0,
        remainingMs: Math.max(0, remaining),
      });
    } else if (isLocked) {
      setUnlockedState({ active: false, remainingMs: 0 });
    }
  }, [isLocked, unlockedAt]);

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);

  const volMa = sma(volumes, 20);
  const rsiSeries = rsi(closes, 14);
  const macdRes = macd(closes, 12, 26, 9);
  const atrSeries = atr(candles, 14);

  const plotW = W - padL - padR;

  const panelH = isMobile
    ? { volume: 48, rsi: 70, macd: 70, atr: 55 }
    : { volume: 60, rsi: 80, macd: 80, atr: 70 };

  const gap = isMobile ? 4 : 6;
  const padT = 2;
  const padB = 2;

  const volScaleMax = p90Max(volumes);
  const volGeo = panelGeo(
    volumes.map((v, i) => Math.max(v, volMa[i] ?? 0)),
    padT,
    padB,
    panelH.volume,
  );
  const rsiGeo = panelGeo(
    rsiSeries.filter((v) => v != null) as number[],
    padT + panelH.volume + gap,
    padB,
    panelH.rsi,
  );
  const macdAll = [...macdRes.hist, ...macdRes.macd, ...macdRes.signal].filter(
    (v) => v != null,
  ) as number[];
  const macdGeo = panelGeo(macdAll, padT + panelH.volume + gap + panelH.rsi + gap, padB, panelH.macd);
  const atrGeo = panelGeo(
    atrSeries.filter((v) => v != null) as number[],
    padT + panelH.volume + gap + panelH.rsi + gap + panelH.macd + gap,
    padB,
    panelH.atr,
  );

  const totalH = padT + panelH.volume + gap + panelH.rsi + gap + panelH.macd + gap + panelH.atr + padB;

  const last = candles[n - 1];
  const shownIdx = hover !== null && hover >= 0 && hover < n ? hover : n - 1;
  const shown = candles[shownIdx];
  const shownVol = valueAt(volumes, shownIdx);
  const shownVolMa = valueAt(volMa, shownIdx);
  const shownRsi = valueAt(rsiSeries, shownIdx);
  const shownMacd = valueAt(macdRes.macd, shownIdx);
  const shownSignal = valueAt(macdRes.signal, shownIdx);
  const shownAtr = valueAt(atrSeries, shownIdx);

  const [expanded, setExpanded] = useState<Record<PanelId, boolean>>({
    volume: true,
    rsi: true,
    macd: true,
    atr: true,
  });

  const pts = (values: (number | null)[], geo: PanelGeo) => {
    const out: string[] = [];
    for (let i = 0; i < n && i < values.length; i++) {
      const v = values[i];
      if (v == null || !Number.isFinite(v)) continue;
      out.push(`${x(i).toFixed(1)},${geo.y(v).toFixed(1)}`);
    }
    return out.join(" ");
  };

  // Right-aligned value pill badge along the right Y-axis
  const valuePill = (color: string, label: string, value: string, top: number) => (
    <g transform={`translate(${padL + plotW + 7}, ${top})`}>
      <rect width={86} height={14} rx={3} fill={color} opacity={0.9} />
      <text x={43} y={9.5} textAnchor="middle" fontSize={8} fontWeight={700} fill="#030405" style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
        {label} · {value}
      </text>
    </g>
  );

  const isIntraday = n > 1 && candles[1].time - candles[0].time < 20 * 3_600_000;

  // Build time axis labels
  const timeLabels: { idx: number; label: string }[] = [];
  const labelEvery = Math.max(1, Math.round(n / 6));
  for (let i = Math.ceil(n / 12); i < n; i += labelEvery) {
    timeLabels.push({
      idx: i,
      label: isIntraday ? TIME_FMT.format(candles[i].time) : DATE_FMT.format(candles[i].time),
    });
  }

  // RSI forced 0-100 scale (override dynamic panelGeo)
  const rsiGeoFixed: PanelGeo = {
    padT: rsiGeo.padT,
    padB: rsiGeo.padB,
    h: rsiGeo.h,
    y: (v: number) => rsiGeo.padT + (1 - (v - 0) / 100) * rsiGeo.h,
    min: 0,
    max: 100,
    range: 100,
    grid: [20, 40, 60, 80],
  };

  const remainingMinutes = Math.floor(unlockedState.remainingMs / 60000);
  const remainingHours = Math.floor(remainingMinutes / 60);
  const remainingDisplay =
    remainingHours > 0
      ? `${remainingHours}h ${remainingMinutes % 60}m`
      : `${remainingMinutes}m`;

  return (
    <div className="w-full flex flex-col gap-0">
      {/* Toggle bar — compact pill buttons to show/hide panels (always visible) */}
      <div className="flex items-center gap-1 px-1 py-1 bg-white/[0.02] border-b border-white/[0.03]">
        {PANEL_IDS.map((pid) => (
          <button
            key={pid}
            type="button"
            onClick={() => setExpanded((prev) => ({ ...prev, [pid]: !prev[pid] }))}
            aria-pressed={expanded[pid]}
            disabled={isLocked}
            className={cn(
              "flex items-center gap-1 px-2 py-1.5 rounded text-[9px] font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none",
              expanded[pid]
                ? "bg-white/[0.05] border border-white/[0.08] text-fg"
                : "bg-white/[0.02] text-muted hover:text-fg",
            )}
            title={`Toggle ${PANEL_LABELS[pid].label}${isLocked ? " — unlock indicators first" : ""}`}
          >
            <span
              className={cn(
                "h-1 w-1.5 rounded",
                expanded[pid] ? "bg-current" : "bg-white/20",
                PANEL_LABELS[pid].color === C_AMBER && "text-amber",
                PANEL_LABELS[pid].color === C_EMERALD && "text-emerald",
                PANEL_LABELS[pid].color === C_VIOLET && "text-violet",
              )}
            />
            {PANEL_LABELS[pid].label}
          </button>
        ))}
      </div>

      {/* Locked overlay — blurred preview with CTA */}
      {isLocked && (
        <div className="relative">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center pointer-events-none z-10"
          >
            <div className="text-center px-4">
              <p className="text-xs font-semibold text-gold/90 mb-1">
                Unlock full indicators
              </p>
              <p className="text-[10px] text-fg/70 mb-3">
                {unlockCost} BVcredit / symbol (24h access)
              </p>
              <button
                type="button"
                className="flex items-center gap-1.5 rounded-xl border border-gold/50 bg-gold/10 px-3 py-2 text-[11px] font-semibold text-gold hover:bg-gold/20 transition-colors pointer-events-auto"
                onClick={() => {
                  const { setSymbol } = useTerminalState();
                  // Navigate to wallet to fund analysis credits
                  window.location.href = "/members/wallet";
                }}
              >
                <span>Unlock Indicators ({unlockCost} BVcredit)</span>
              </button>
            </div>
          </div>
          {/* Panels rendered underneath, blurred */}
          <div className="filter blur-[8px] opacity-50 pointer-events-none">
            {renderPanels(false)}
          </div>
        </div>
      )}

      {/* Unlocked state — full panels + status badge */}
      {!isLocked && (
        <div className="relative">
          {/* Status badge */}
          <div className="flex items-center justify-between px-2 py-1.5 bg-mint/10 border border-mint/20 rounded-lg mb-2">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-mint">
              <span className="h-2 w-2 rounded-full bg-mint animate-pulse" />
              Unlocked · 24h access
            </span>
            {unlockedState.active && (
              <span className="text-[9px] text-fg/60 font-mono">
                {remainingHours > 0 ? remainingDisplay : `${remainingMinutes}m`} remaining
              </span>
            )}
          </div>
          {renderPanels(true)}
        </div>
      )}
    </div>
  );

  function renderPanels(active: boolean) {
    return (
      <>
        {/* ===================== PANEL 1: VOLUME (compact, max 60px) ===================== */}
        {expanded.volume && (
          <>
            <div className="flex items-center justify-between gap-2 px-2 py-1 bg-white/[0.02] border-b border-white/[0.03]">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-muted">VOLUME (20 MA)</span>
              <div className="inline-flex items-center gap-1">
                <span className="h-1 w-3 rounded" style={{ backgroundColor: C_AMBER }} aria-hidden="true" />
                <span className="text-[8px] font-mono tabular-nums text-fg/90">{formatCompact(shownVol)}</span>
              </div>
            </div>
            <svg
              viewBox={`0 0 ${W} ${panelH.volume}`}
              className="w-full touch-none select-none"
              role="img"
              aria-label="Volume histogram with 20-period moving average"
            >
              <defs>
                <clipPath id="bv-vol-clip">
                  <rect x={padL} y={0} width={plotW} height={panelH.volume} />
                </clipPath>
              </defs>
              {volGeo.grid.map((g) => (
                <line
                  key={`vg-${g}`}
                  x1={padL}
                  x2={padL + plotW}
                  y1={volGeo.y(g)}
                  y2={volGeo.y(g)}
                  stroke={C_GRID}
                  strokeWidth={0.5}
                  strokeDasharray="2 4"
                />
              ))}
              <g clipPath="url(#bv-vol-clip)">
                {candles.map((c, i) => {
                  const isUp = c.close >= c.open;
                  const barH = Math.max(1, (c.volume / volScaleMax) * panelH.volume);
                  return (
                    <rect
                      key={`vol-${c.time}`}
                      x={x(i) - Math.max(1, step * 0.62) / 2}
                      y={panelH.volume - barH}
                      width={Math.max(1, step * 0.62)}
                      height={barH}
                      fill={isUp ? C_BULL : C_BEAR}
                      opacity={hover === i ? 0.85 : 0.3}
                    />
                  );
                })}
                <polyline
                  points={pts(volMa, volGeo)}
                  fill="none"
                  stroke={C_AMBER}
                  strokeWidth={1.8}
                  strokeOpacity={0.95}
                  strokeLinejoin="round"
                />
              </g>
              {volGeo.grid.map((g, k) => (
                <text
                  key={`vl-${k}`}
                  x={padL - 6}
                  y={volGeo.y(g) + 3.5}
                  fontSize={8}
                  fill={C_TEXT_MUTED}
                  textAnchor="end"
                  style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
                >
                  {formatCompact(g)}
                </text>
              ))}
              {/* Right-aligned current value pill */}
              {valuePill(C_AMBER, "VOL", formatCompact(shownVol), 10)}
              {hover !== null && hover < n && (
                <line
                  x1={x(hover)}
                  x2={x(hover)}
                  y1={0}
                  y2={panelH.volume}
                  stroke="rgba(255,255,255,0.15)"
                  strokeDasharray="2 4"
                  strokeWidth={0.5}
                  pointerEvents="none"
                />
              )}
            </svg>
            <rect x={padL} y={panelH.volume} width={plotW} height={1} fill={C_DIVIDER} />
          </>
        )}

        {/* ===================== PANEL 2: RSI (14) ===================== */}
        {expanded.rsi && (
          <>
            <div className="flex items-center justify-between gap-2 px-2 py-1 bg-white/[0.02] border-b border-white/[0.03]">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-muted">RSI (14)</span>
              <div className="inline-flex items-center gap-1">
                <span className="h-1 w-3 rounded" style={{ backgroundColor: C_EMERALD }} aria-hidden="true" />
                <span className="text-[8px] font-mono tabular-nums text-fg/90">{shownRsi.toFixed(1)}</span>
              </div>
            </div>
            <svg
              viewBox={`0 0 ${W} ${panelH.rsi}`}
              className="w-full touch-none select-none"
              role="img"
              aria-label="RSI 14 indicator with overbought/oversold levels"
            >
              <defs>
                <clipPath id="bv-rsi-clip">
                  <rect x={padL} y={0} width={plotW} height={panelH.rsi} />
                </clipPath>
              </defs>
              {/* Shaded overbought/oversold bands (30-70) */}
              <rect
                x={padL}
                y={rsiGeoFixed.y(70)}
                width={plotW}
                height={rsiGeoFixed.y(30) - rsiGeoFixed.y(70)}
                fill={C_BEAR}
                opacity={0.06}
              />
              <rect
                x={padL}
                y={rsiGeoFixed.y(30)}
                width={plotW}
                height={rsiGeoFixed.y(70) - rsiGeoFixed.y(30)}
                fill={C_BULL}
                opacity={0.06}
              />
              {/* Reference levels: 70, 50, 30 */}
              {[
                { v: 70, label: "70", color: C_BEAR },
                { v: 50, label: "50", color: C_TEXT_MUTED },
                { v: 30, label: "30", color: C_BULL },
              ].map((lvl) => {
                const yy = rsiGeoFixed.y(lvl.v);
                return (
                  <g key={lvl.v}>
                    <line
                      x1={padL}
                      x2={padL + plotW}
                      y1={yy}
                      y2={yy}
                      stroke={lvl.color}
                      strokeWidth={1}
                      strokeOpacity={0.5}
                      strokeDasharray="4 4"
                    />
                    <text
                      x={padL + plotW + 7}
                      y={yy + 3.5}
                      fontSize={8}
                      fill={lvl.color}
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {lvl.label}
                    </text>
                  </g>
                );
              })}
              <g clipPath="url(#bv-rsi-clip)">
                <polyline
                  points={pts(rsiSeries, rsiGeoFixed)}
                  fill="none"
                  stroke={C_EMERALD}
                  strokeWidth={2}
                  strokeOpacity={0.95}
                  strokeLinejoin="round"
                />
              </g>
              {rsiGeoFixed.grid.map((g, k) => (
                <text
                  key={`rl-${k}`}
                  x={padL - 6}
                  y={rsiGeoFixed.y(g) + 3.5}
                  fontSize={8}
                  fill={C_TEXT_MUTED}
                  textAnchor="end"
                  style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
                >
                  {g.toFixed(0)}
                </text>
              ))}
              {/* Right-aligned current value pill */}
              {valuePill(C_EMERALD, "RSI", shownRsi.toFixed(1), 10)}
              {hover !== null && hover < n && (
                <line
                  x1={x(hover)}
                  x2={x(hover)}
                  y1={0}
                  y2={panelH.rsi}
                  stroke="rgba(255,255,255,0.15)"
                  strokeDasharray="2 4"
                  strokeWidth={0.5}
                  pointerEvents="none"
                />
              )}
            </svg>
            <rect x={padL} y={panelH.rsi} width={plotW} height={1} fill={C_DIVIDER} />
          </>
        )}

        {/* ===================== PANEL 3: MACD (12,26,9) ===================== */}
        {expanded.macd && (
          <>
            <div className="flex items-center justify-between gap-2 px-2 py-1 bg-white/[0.02] border-b border-white/[0.03]">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-muted">MACD (12,26,9)</span>
              <div className="inline-flex items-center gap-1">
                <span className="h-1 w-3 rounded" style={{ backgroundColor: C_VIOLET }} aria-hidden="true" />
                <span className="text-[8px] font-mono tabular-nums text-fg/90">{shownMacd.toFixed(4)} / {shownSignal.toFixed(4)}</span>
              </div>
            </div>
            <svg
              viewBox={`0 0 ${W} ${panelH.macd}`}
              className="w-full touch-none select-none"
              role="img"
              aria-label="MACD 12,26,9 indicator with signal line and histogram"
            >
              <defs>
                <clipPath id="bv-macd-clip">
                  <rect x={padL} y={0} width={plotW} height={panelH.macd} />
                </clipPath>
              </defs>
              {/* Zero baseline — prominent */}
              <line
                x1={padL}
                x2={padL + plotW}
                y1={macdGeo.y(0)}
                y2={macdGeo.y(0)}
                stroke="rgba(255,255,255,0.2)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <g clipPath="url(#bv-macd-clip)">
                {candles.map((_c, i) => {
                  const hVal = macdRes.hist[i];
                  if (hVal == null || !Number.isFinite(hVal)) return null;
                  const y0 = macdGeo.y(0);
                  const y1 = macdGeo.y(hVal);
                  const barH = Math.abs(y1 - y0);
                  return (
                    <rect
                      key={`macdh-${i}`}
                      x={x(i) - Math.max(1, step * 0.62) / 2}
                      y={hVal >= 0 ? y1 : y0}
                      width={Math.max(1, step * 0.62)}
                      height={barH}
                      fill={hVal >= 0 ? C_BULL : C_BEAR}
                      opacity={hover === i ? 0.85 : 0.5}
                    />
                  );
                })}
                <polyline
                  points={pts(macdRes.macd, macdGeo)}
                  fill="none"
                  stroke={C_BULL}
                  strokeWidth={2}
                  strokeOpacity={0.95}
                  strokeLinejoin="round"
                />
                <polyline
                  points={pts(macdRes.signal, macdGeo)}
                  fill="none"
                  stroke={C_AMBER}
                  strokeWidth={2}
                  strokeOpacity={0.9}
                  strokeLinejoin="round"
                />
              </g>
              {hover !== null && hover < n && (
                <line
                  x1={x(hover)}
                  x2={x(hover)}
                  y1={0}
                  y2={panelH.macd}
                  stroke="rgba(255,255,255,0.15)"
                  strokeDasharray="2 4"
                  strokeWidth={0.5}
                  pointerEvents="none"
                />
              )}
            </svg>
            <rect x={padL} y={panelH.macd} width={plotW} height={1} fill={C_DIVIDER} />
          </>
        )}

        {/* ===================== PANEL 4: ATR (14) ===================== */}
        {expanded.atr && (
          <>
            <div className="flex items-center justify-between gap-2 px-2 py-1 bg-white/[0.02] border-b border-white/[0.03]">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-muted">ATR (14)</span>
              <div className="inline-flex items-center gap-1">
                <span className="h-1 w-3 rounded" style={{ backgroundColor: C_VIOLET }} aria-hidden="true" />
                <span className="text-[8px] font-mono tabular-nums text-fg/90">{formatPrice(shownAtr, decimals, prefix)}</span>
              </div>
            </div>
            <svg
              viewBox={`0 0 ${W} ${panelH.atr}`}
              className="w-full touch-none select-none"
              role="img"
              aria-label="ATR 14 volatility indicator"
            >
              <defs>
                <clipPath id="bv-atr-clip">
                  <rect x={padL} y={0} width={plotW} height={panelH.atr} />
                </clipPath>
              </defs>
              <g clipPath="url(#bv-atr-clip)">
                <polyline
                  points={pts(atrSeries, atrGeo)}
                  fill="none"
                  stroke={C_VIOLET}
                  strokeWidth={2}
                  strokeOpacity={0.95}
                  strokeLinejoin="round"
                />
              </g>
              {atrGeo.grid.map((g, k) => (
                <text
                  key={`al-${k}`}
                  x={padL - 6}
                  y={atrGeo.y(g) + 3.5}
                  fontSize={8}
                  fill={C_TEXT_MUTED}
                  textAnchor="end"
                  style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
                >
                  {formatPrice(g, decimals, prefix)}
                </text>
              ))}
              {/* Right-aligned current value pill */}
              {valuePill(C_VIOLET, "ATR", formatPrice(shownAtr, decimals, prefix), 10)}
              {hover !== null && hover < n && (
                <line
                  x1={x(hover)}
                  x2={x(hover)}
                  y1={0}
                  y2={panelH.atr}
                  stroke="rgba(255,255,255,0.15)"
                  strokeDasharray="2 4"
                  strokeWidth={0.5}
                  pointerEvents="none"
                />
              )}
            </svg>
          </>
        )}

        {/* ===================== SHARED X-AXIS (date labels at very bottom) ===================== */}
        <div className="flex items-center justify-between gap-2 px-2 py-1 bg-white/[0.02] border-t border-white/[0.03]">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-muted">TIME</span>
          <span className="text-[9px] text-muted font-mono">{isIntraday ? "Intraday" : "Daily"}</span>
        </div>
        <svg
          viewBox={`0 0 ${W} 26`}
          className="w-full touch-none select-none"
          role="img"
          aria-label="Shared time axis"
        >
          {timeLabels.map((t) => (
            <text
              key={`t-${t.idx}`}
              x={x(t.idx)}
              y={20}
              textAnchor="middle"
              fontSize={9}
              fill="#7d8895"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              {t.label}
            </text>
          ))}
        </svg>
      </>
    );
  }
}
