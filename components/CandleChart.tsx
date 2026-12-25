"use client";

import { useMemo, useState } from "react";
import { cn, formatCompact, formatPct, formatPrice } from "@/lib/format";
import type { Candle } from "@/lib/types";

interface CandleChartProps {
  candles: Candle[];
  ema20: number[];
  ema50: number[];
  decimals: number;
  prefix?: string;
  height?: number;
  /** Symbol for the top-left legend (e.g. EURUSD). */
  symbol?: string;
  /** Instrument display name for the top-left legend. */
  name?: string;
  /** Active timeframe for the top-level legend (e.g. 1D). */
  timeframe?: string;
  /** Last traded price from the live quote feed (may differ from candle close). */
  livePrice?: number;
  /** Externally controlled hover candle index (synced with indicator panels). */
  hover?: number | null;
  /** Callback when the hover index changes. */
  onHover?: (index: number | null) => void;
}

const W = 800;

const DATE_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
const TIME_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

function axisDecimals(decimals: number, range: number): number {
  if (range <= 0) return decimals;
  return Math.max(0, Math.min(decimals, Math.ceil(-Math.log10(range / 5)) + 1));
}

export function CandleChart({ candles, ema20, ema50, decimals, prefix = "", height = 360, symbol, name, timeframe, livePrice, hover: externalHover, onHover }: CandleChartProps) {
  const [innerHover, setInnerHover] = useState<number | null>(null);
  const hover = externalHover !== undefined ? externalHover : innerHover;
  const n = candles.length;

  const geo = useMemo(() => {
    const padL = 4;
    const padR = 82;
    const padT = 8;
    const padB = 24; // room for time labels at bottom
    const plotW = W - padL - padR;
    const priceH = height - padT - padB;
    const step = plotW / Math.max(1, n);

    let min = Infinity;
    let max = -Infinity;
    for (const c of candles) {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    }
    const pad = (max - min) * 0.07 || max * 0.01 || 1;
    min -= pad;
    max += pad;
    const range = max - min || 1;

    const isIntraday = n > 1 && candles[1].time - candles[0].time < 20 * 3_600_000;

    const x = (i: number) => padL + step * (i + 0.5);
    const y = (v: number) => padT + (1 - (v - min) / range) * priceH;

    const gridPrices = Array.from({ length: 5 }, (_, k) => min + (range * (k + 1)) / 6);
    const labelEvery = Math.max(1, Math.round(n / 6));
    const timeIdx: number[] = [];
    for (let i = Math.ceil(n / 12); i < n; i += labelEvery) timeIdx.push(i);

    return { padL, padR, padT, padB, plotW, priceH, step, min, max, range, isIntraday, x, y, gridPrices, timeIdx };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, n, height]);

  if (n === 0) {
    return <div className="grid h-64 place-items-center text-sm text-muted">No chart data</div>;
  }

  const { padL, padR, padT, padB, plotW, priceH, step, min, max, range, isIntraday, x, y, gridPrices, timeIdx } = geo;
  const last = candles[n - 1];
  const shownIdx = hover !== null && hover >= 0 && hover < n ? hover : n - 1;
  const shown = candles[shownIdx];
  const prevShown = candles[shownIdx - 1] ?? shown;
  const shownChg = ((shown.close - prevShown.close) / prevShown.close) * 100;
  const up = shown.close >= shown.open;
  const lastUp = last.close >= last.open;

  const displayPrice = livePrice != null && Number.isFinite(livePrice) ? livePrice : last.close;
  const displayUp = displayPrice >= last.open;

  const emaLine = (values: number[]) => {
    const pts: string[] = [];
    for (let i = 0; i < n && i < values.length; i++) {
      if (values[i] > 0) pts.push(`${x(i).toFixed(1)},${y(values[i]).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const bodyW = Math.max(1.2, step * 0.62);
  const ad = axisDecimals(decimals, max - min);
  const lastLabel = formatPrice(displayPrice, decimals, prefix);
  const labelW = Math.max(52, lastLabel.length * 6.4 + 10);
  const lastY = y(displayPrice);
  const chipY = Math.min(height - 20, Math.max(padT, lastY - 9.5));

  const handleMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.floor((px - padL) / step);
    const next = Math.min(n - 1, Math.max(0, idx));
    if (externalHover !== undefined && onHover) {
      onHover(next);
    } else {
      setInnerHover(next);
    }
  };

  const handleLeave = () => {
    if (externalHover !== undefined && onHover) {
      onHover(null);
    } else {
      setInnerHover(null);
    }
  };

  return (
    <div>
      {/* Legend row 1: symbol + name + candle count + timeframe (outside chart) */}
      <div className="mb-1 flex items-center gap-2 px-1">
        {symbol && (
          <span className="font-display text-xs font-bold text-fg uppercase tracking-wide">{symbol}</span>
        )}
        {name && (
          <span className="text-[10px] text-fg truncate max-w-[120px]">{name}</span>
        )}
        <span className="ml-auto flex items-center gap-1 text-[10px] text-muted font-mono">
          <span>{n} candles</span>
          <span className="text-line px-1">·</span>
          <span>{timeframe ?? "1D"}</span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label="Price candlestick chart with EMA 20 and EMA 50 overlays"
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
      >
        {/* EMA legend overlay — top-left inside chart area */}
        <g transform={`translate(${padL + 6}, ${padT + 10})`}>
          <rect width={120} height={32} rx={4} fill="#0b0f14" opacity={0.8} stroke="rgba(255,255,255,0.06)" strokeWidth={0.5} />
          <g transform="translate(8, 10)">
            <rect width={6} height={6} rx={1} fill="#00e5cc" />
            <text x={12} y={7.5} fontSize={8.5} fill="#00e5cc" fontWeight={600} style={{ fontFamily: "var(--font-mono)" }}>EMA 20</text>
            <text x={62} y={7.5} fontSize={8.5} fill="#00e5cc" fontWeight={600} style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>{formatPrice(ema20[shownIdx] ?? 0, decimals, prefix)}</text>
          </g>
          <g transform="translate(8, 22)">
            <rect width={6} height={6} rx={1} fill="#e2c07d" />
            <text x={12} y={19.5} fontSize={8.5} fill="#e2c07d" fontWeight={600} style={{ fontFamily: "var(--font-mono)" }}>EMA 50</text>
            <text x={62} y={19.5} fontSize={8.5} fill="#e2c07d" fontWeight={600} style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>{formatPrice(ema50[shownIdx] ?? 0, decimals, prefix)}</text>
          </g>
        </g>

        {/* horizontal grid + price labels */}
        {gridPrices.map((p) => (
          <g key={p}>
            <line x1={padL} x2={padL + plotW} y1={y(p)} y2={y(p)} stroke="rgba(255,255,255,0.04)" strokeWidth="0.5" strokeDasharray="2 4" />
            <line
              x1={padL + plotW - 3}
              x2={padL + plotW}
              y1={y(p)}
              y2={y(p)}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="0.5"
            />
            {Math.abs(y(p) - lastY) > 22 && (
              <text
                x={padL + plotW + 8}
                y={y(p) + 3.5}
                fontSize={10}
                fill="#94a3b8"
                style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
              >
                {formatPrice(p, ad, prefix)}
              </text>
            )}
          </g>
        ))}

        {/* ===== WATERMARK: Centered BlackVant emblem (subtle, behind chart) ===== */}
        <g pointerEvents="none" style={{ userSelect: "none", pointerEvents: "none" }}>
          <image
            href="/brand/blackvant-emblem-circle.png"
            x={padL + plotW / 2 - 140}
            y={padT + priceH / 2 - 140}
            width={280}
            height={280}
            opacity="0.10"
            style={{ pointerEvents: "none", userSelect: "none" }}
          />
          <text
            x={padL + plotW / 2}
            y={padT + priceH / 2 + 160}
            textAnchor="middle"
            fontSize={20}
            fontWeight={600}
            letterSpacing="0.28em"
            fill="rgba(255,255,255,0.10)"
            style={{ fontFamily: "var(--font-mono)", pointerEvents: "none", userSelect: "none" }}
          >
            BLACKVANT
          </text>
        </g>

        {/* EMA overlays (clipped to the price plot area) */}
        <defs>
          <clipPath id="bv-price-clip">
            <rect x={padL} y={padT - 2} width={plotW} height={priceH + 4} />
          </clipPath>
        </defs>
        <g clipPath="url(#bv-price-clip)">
          <polyline points={emaLine(ema20)} fill="none" stroke="#00e5cc" strokeWidth={1.8} strokeOpacity={0.95} strokeLinejoin="round" />
          <polyline points={emaLine(ema50)} fill="none" stroke="#e2c07d" strokeWidth={1.8} strokeOpacity={0.9} strokeLinejoin="round" />
        </g>

        {/* candles */}
        {candles.map((c, i) => {
          const isUp = c.close >= c.open;
          const color = isUp ? "#00e5cc" : "#ff5c7a";
          const cx = x(i);
          const top = y(Math.max(c.open, c.close));
          const bottom = y(Math.min(c.open, c.close));
          const h = Math.max(1.1, bottom - top);
          return (
            <g key={c.time} opacity={hover === null || hover === i ? 1 : 0.55}>
              <line x1={cx} x2={cx} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth={1.1} />
              <rect x={cx - bodyW / 2} y={top} width={bodyW} height={h} fill={isUp ? color : "#ff5c7a"} rx={0.6} />
            </g>
          );
        })}

        {/* last price line (from live quote feed when available) */}
        <line
          x1={padL}
          x2={padL + plotW}
          y1={y(displayPrice)}
          y2={y(displayPrice)}
          stroke={displayUp ? "#00e5cc" : "#ff5c7a"}
          strokeWidth={1}
          strokeDasharray="4 4"
          opacity={0.75}
        />
        <g transform={`translate(${padL + plotW + 4}, ${chipY})`}>
          <rect width={labelW} height={19} rx={4} fill={displayUp ? "#00e5cc" : "#ff5c7a"} />
          <text x={labelW / 2} y={13} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#030405" style={{ fontFamily: "var(--font-mono)" }}>
            {lastLabel}
          </text>
        </g>

        {/* crosshair (subtle lines only; no stray marker dots) */}
        {hover !== null && hover < n && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={priceH + padT} stroke="rgba(255,255,255,0.15)" strokeDasharray="2 4" strokeWidth={0.5} />
            <line x1={padL} x2={padL + plotW} y1={y(candles[hover].close)} y2={y(candles[hover].close)} stroke="rgba(255,255,255,0.12)" strokeDasharray="2 4" strokeWidth={0.5} />
          </g>
        )}
      </svg>

      {/* OHLC + % change row — between chart and sub-panels */}
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px]">
        <span className="num text-muted">
          {isIntraday ? TIME_FMT.format(shown.time) : DATE_FMT.format(shown.time)} UTC
        </span>
        <span className="text-faint">
          O <span className="num text-fg">{formatPrice(shown.open, decimals, prefix)}</span>
        </span>
        <span className="text-faint">
          H <span className="num text-fg">{formatPrice(shown.high, decimals, prefix)}</span>
        </span>
        <span className="text-faint">
          L <span className="num text-fg">{formatPrice(shown.low, decimals, prefix)}</span>
        </span>
        <span className="text-faint">
          C <span className={cn("num font-semibold", up ? "text-mint" : "text-bear")}>{formatPrice(shown.close, decimals, prefix)}</span>
        </span>
        <span className={cn("num ml-auto font-semibold", shownChg >= 0 ? "text-mint" : "text-bear")}>
          {formatPct(shownChg)}
        </span>
      </div>
    </div>
  );
}
