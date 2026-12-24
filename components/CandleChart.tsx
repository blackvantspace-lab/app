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
  /** Active timeframe for the top-left legend (e.g. 1D). */
  timeframe?: string;
}

const W = 800;

const DATE_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }); // e.g. 25 Nov
const TIME_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

function axisDecimals(decimals: number, range: number): number {
  if (range <= 0) return decimals;
  return Math.max(0, Math.min(decimals, Math.ceil(-Math.log10(range / 5)) + 1));
}

export function CandleChart({ candles, ema20, ema50, decimals, prefix = "", height = 380, symbol, name, timeframe }: CandleChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const n = candles.length;

  const geo = useMemo(() => {
    const padL = 4;
    const padR = 82;
    const padT = 8;
    const padB = 24;
    const volH = Math.round(height * 0.14);
    const gap = 14;
    const plotW = W - padL - padR;
    const priceH = height - padT - padB - volH - gap;
    const volTop = padT + priceH + gap;
    const step = plotW / Math.max(1, n);

    // Price range is driven by the candles; EMA lines are clipped to the plot area.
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

    const maxVol = Math.max(...candles.map((c) => c.volume), 1);
    const isIntraday = n > 1 && candles[1].time - candles[0].time < 20 * 3_600_000;

    const x = (i: number) => padL + step * (i + 0.5);
    const y = (v: number) => padT + (1 - (v - min) / range) * priceH;

    const gridPrices = Array.from({ length: 5 }, (_, k) => min + (range * (k + 1)) / 6);
    const labelEvery = Math.max(1, Math.round(n / 6));
    const timeIdx: number[] = [];
    for (let i = Math.ceil(n / 12); i < n; i += labelEvery) timeIdx.push(i);

    return { padL, padR, padT, padB, plotW, priceH, volTop, volH, step, min, max, range, maxVol, isIntraday, x, y, gridPrices, timeIdx };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, n, height]);

  if (n === 0) {
    return <div className="grid h-64 place-items-center text-sm text-muted">No chart data</div>;
  }

  const { padL, padR, padT, padB, plotW, priceH, volTop, volH, step, maxVol, isIntraday, x, y, gridPrices, timeIdx } = geo;
  const last = candles[n - 1];
  const shownIdx = hover !== null && hover >= 0 && hover < n ? hover : n - 1;
  const shown = candles[shownIdx];
  const prevShown = candles[shownIdx - 1] ?? shown;
  const shownChg = ((shown.close - prevShown.close) / prevShown.close) * 100;
  const up = shown.close >= shown.open;
  const lastUp = last.close >= last.open;

  const emaLine = (values: number[]) => {
    const pts: string[] = [];
    for (let i = 0; i < n && i < values.length; i++) {
      if (values[i] > 0) pts.push(`${x(i).toFixed(1)},${y(values[i]).toFixed(1)}`);
    }
    return pts.join(" ");
  };

  const bodyW = Math.max(1.2, step * 0.62);
  const ad = axisDecimals(decimals, geo.max - geo.min);
  const lastLabel = formatPrice(last.close, decimals, prefix);
  // Dynamic EMA / volume values at the shown (hover or last) candle.
  const shownEma20 = ema20[shownIdx] ?? 0;
  const shownEma50 = ema50[shownIdx] ?? 0;
  const shownVol = last.volume;
  const labelW = Math.max(52, lastLabel.length * 6.4 + 10);
  const lastY = y(last.close);
  const chipY = Math.min(height - 20, Math.max(padT, lastY - 9.5));

  const handleMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.floor((px - padL) / step);
    setHover(Math.min(n - 1, Math.max(0, idx)));
  };

  return (
    <div>
      {/* Legend row 1: symbol + name + candle count + timeframe */}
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

      {/* Legend row 2: dynamic EMA values (cyan EMA 20 / amber EMA 50) */}
      <div className="mb-1 flex items-center gap-4 px-1 text-[11px] font-mono tabular-nums">
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-3 rounded bg-mint" aria-hidden="true" />
          <span className="text-xs text-fg/90">EMA 20</span>
          <span className="text-xs text-mint">{formatPrice(shownEma20, decimals, prefix)}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-3 rounded bg-amber" aria-hidden="true" />
          <span className="text-xs text-fg/90">EMA 50</span>
          <span className="text-xs text-gold">{formatPrice(shownEma50, decimals, prefix)}</span>
        </span>
      </div>

      {/* Legend row 3: OHLC + % change */}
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

      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label="Price candlestick chart with EMA 20 and EMA 50 overlays"
        onMouseMove={handleMove}
        onMouseLeave={() => setHover(null)}
      >
        {/* horizontal grid + price labels */}
        {gridPrices.map((p) => (
          <g key={p}>
            <line x1={padL} x2={padL + plotW} y1={y(p)} y2={y(p)} stroke="rgba(255,255,255,0.04)" strokeWidth="0.5" strokeDasharray="2 4" />
            {/* Fine tick mark on right price axis */}
            <line
              x1={padL + plotW - 3}
              x2={padL + plotW}
              y1={y(p)}
              y2={y(p)}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="0.5"
            />
            {/* Hide axis labels that would collide with the last-price chip. */}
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

        {/* vertical grid lines (at time label positions) */}
        {timeIdx.map((i) => (
          <line
            key={`vg-${i}`}
            x1={x(i)}
            x2={x(i)}
            y1={padT}
            y2={volTop}
            stroke="rgba(255,255,255,0.03)"
            strokeWidth="0.5"
            strokeDasharray="2 4"
          />
        ))}

        {/* volume bars */}
        {candles.map((c, i) => {
          const h = Math.max(1, (c.volume / maxVol) * volH);
          const isUp = c.close >= c.open;
          return (
            <rect
              key={`v-${c.time}`}
              x={x(i) - bodyW / 2}
              y={volTop + volH - h}
              width={bodyW}
              height={h}
              fill={isUp ? "#00e5cc" : "#ff5c7a"}
              opacity={hover === i ? 0.75 : 0.28}
            />
          );
        })}
        <text x={padL} y={volTop - 5} fontSize={9.5} fill="#8b949e" style={{ fontFamily: "var(--font-mono)" }} letterSpacing="0.08em">
          VOLUME
        </text>
        {/* Volume value label - right side of volume pane */}
        <text
          x={padL + plotW - 4}
          y={volTop - 5}
          fontSize={9.5}
          fill="#8b949e"
          style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
          textAnchor="end"
        >
          Vol: {formatCompact(shownVol)}
        </text>

        {/* EMA overlays (clipped to the price plot area) */}
        <defs>
          <clipPath id="bv-price-clip">
            <rect x={padL} y={padT - 2} width={plotW} height={priceH + 4} />
          </clipPath>
        </defs>
        <g clipPath="url(#bv-price-clip)">
          <polyline points={emaLine(ema20)} fill="none" stroke="#00e5cc" strokeWidth={1.5} strokeOpacity={0.9} strokeLinejoin="round" />
          <polyline points={emaLine(ema50)} fill="none" stroke="#e2c07d" strokeWidth={1.5} strokeOpacity={0.85} strokeLinejoin="round" />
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

        {/* last price line */}
        <line
          x1={padL}
          x2={padL + plotW}
          y1={y(last.close)}
          y2={y(last.close)}
          stroke={lastUp ? "#00e5cc" : "#ff5c7a"}
          strokeWidth={1}
          strokeDasharray="4 4"
          opacity={0.75}
        />
        <g transform={`translate(${padL + plotW + 4}, ${chipY})`}>
          <rect width={labelW} height={19} rx={4} fill={lastUp ? "#00e5cc" : "#ff5c7a"} />
          <text x={labelW / 2} y={13} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#030405" style={{ fontFamily: "var(--font-mono)" }}>
            {lastLabel}
          </text>
        </g>

        {/* time labels */}
        {timeIdx.map((i) => (
          <text
            key={`t-${i}`}
            x={x(i)}
            y={height - 6}
            textAnchor="middle"
            fontSize={10}
            fill="#8b949e"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {isIntraday ? TIME_FMT.format(candles[i].time) : DATE_FMT.format(candles[i].time)}
          </text>
        ))}

        {/* crosshair (subtle lines only; no stray marker dots) */}
        {hover !== null && hover < n && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={volTop} stroke="rgba(255,255,255,0.15)" strokeDasharray="2 4" strokeWidth="0.5" />
            <line x1={padL} x2={padL + plotW} y1={y(candles[hover].close)} y2={y(candles[hover].close)} stroke="rgba(255,255,255,0.12)" strokeDasharray="2 4" strokeWidth="0.5" />
          </g>
        )}
      </svg>

      <div className="mt-2 flex items-center gap-5 px-1 text-[10px] text-muted font-mono tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded bg-mint" aria-hidden="true" />
          <span className="text-xs text-fg/90">EMA 20</span>
          <span className="text-xs text-mint">{formatPrice(shownEma20, decimals, prefix)}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded bg-amber" aria-hidden="true" />
          <span className="text-xs text-fg/90">EMA 50</span>
          <span className="text-xs text-gold">{formatPrice(shownEma50, decimals, prefix)}</span>
        </span>
        <span className="ml-auto text-[10px] text-faint">Hover for crosshair</span>
      </div>
    </div>
  );
}
