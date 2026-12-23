"use client";

import { useMemo, useRef, useState } from "react";
import { cn, formatPct, formatPrice } from "@/lib/format";
import type { Candle } from "@/lib/types";

interface TerminalChartProps {
  candles: Candle[];
  ema20: number[];
  ema50: number[];
  ema200?: number[];
  decimals: number;
  prefix?: string;
  height?: number;
  showEma200?: boolean;
  watermark?: boolean;
  signalMarkers?: Array<{
    type: "buy" | "sell" | "neutral";
    time: number;
    price: number;
    label: string;
  }>;
  priceLines?: {
    entry?: number;
    stopLoss?: number;
    takeProfit1?: number;
    takeProfit2?: number;
  };
}

const W = 800;

const DATE_FMT = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
const TIME_FMT = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function axisDecimals(decimals: number, range: number): number {
  if (range <= 0) return decimals;
  return Math.max(0, Math.min(decimals, Math.ceil(-Math.log10(range / 5)) + 1));
}

export function TerminalChart({
  candles,
  ema20,
  ema50,
  ema200,
  decimals,
  prefix = "",
  height = 520,
  showEma200 = false,
  watermark = true,
  signalMarkers = [],
  priceLines,
}: TerminalChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const n = candles.length;

  const geo = useMemo(() => {
    const padL = 52;  // Increased left padding for VOLUME label and price labels
    const padR = 82;
    const padT = 8;
    const padB = 24;
    const volH = Math.round(height * 0.14);
    const gap = 14;
    const plotW = W - padL - padR;
    const priceH = height - padT - padB - volH - gap;
    const volTop = padT + priceH + gap;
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

    const maxVol = Math.max(...candles.map((c) => c.volume), 1);
    const isIntraday = n > 1 && candles[1].time - candles[0].time < 20 * 3_600_000;

    const x = (i: number) => padL + step * (i + 0.5);
    const y = (v: number) => padT + (1 - (v - min) / range) * priceH;

    const gridPrices = Array.from({ length: 5 }, (_, k) => min + (range * (k + 1)) / 6);
    const labelEvery = Math.max(1, Math.round(n / 6));
    const timeIdx: number[] = [];
    for (let i = Math.ceil(n / 12); i < n; i += labelEvery) timeIdx.push(i);

    return {
      padL,
      padR,
      padT,
      padB,
      plotW,
      priceH,
      volTop,
      volH,
      step,
      min,
      max,
      range,
      maxVol,
      isIntraday,
      x,
      y,
      gridPrices,
      timeIdx,
    };
  }, [candles, n, height]);

  if (n === 0) {
    return (
      <div className="grid h-64 place-items-center text-sm text-muted" role="status" aria-label="No chart data">
        No chart data
      </div>
    );
  }

  const {
    padL,
    padR,
    padT,
    padB,
    plotW,
    priceH,
    volTop,
    volH,
    step,
    maxVol,
    isIntraday,
    x,
    y,
    gridPrices,
    timeIdx,
  } = geo;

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
    <div className="w-full">
      {/* OHLC readout */}
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px]">
        <span className="num text-muted">
          {isIntraday ? TIME_FMT.format(shown.time) : DATE_FMT.format(shown.time)} UTC
        </span>
        <span className="text-faint">O <span className="num text-fg">{formatPrice(shown.open, decimals, prefix)}</span></span>
        <span className="text-faint">H <span className="num text-fg">{formatPrice(shown.high, decimals, prefix)}</span></span>
        <span className="text-faint">L <span className="num text-fg">{formatPrice(shown.low, decimals, prefix)}</span></span>
        <span className="text-faint">
          C <span className={cn("num font-semibold", up ? "text-mint" : "text-bear")}>{formatPrice(shown.close, decimals, prefix)}</span>
        </span>
        <span className={cn("num ml-auto font-semibold", shownChg >= 0 ? "text-mint" : "text-bear")}>{formatPct(shownChg)}</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label="Price candlestick chart with EMA overlays and signal markers"
        onMouseMove={handleMove}
        onMouseLeave={() => setHover(null)}
      >
        {/* Background grid */}
        <defs>
          <pattern id="grid-pattern" width="56" height="56" patternUnits="userSpaceOnUse">
            <path d="M 56 0 L 0 0 0 56" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x={padL} y={padT} width={plotW} height={priceH} fill="url(#grid-pattern)" />

        {/* Horizontal grid lines + price labels */}
        {gridPrices.map((p) => (
          <g key={p}>
            <line
              x1={padL}
              x2={padL + plotW}
              y1={y(p)}
              y2={y(p)}
              stroke="rgba(255,255,255,0.055)"
              strokeDasharray="3 4"
            />
            {Math.abs(y(p) - lastY) > 22 && (
              <text
                x={padL + plotW + 10}
                y={y(p) + 3.5}
                fontSize={10.5}
                fill="#94a3b8"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {formatPrice(p, ad, prefix)}
              </text>
            )}
          </g>
        ))}

        {/* Watermark logo - clean text only, no circle background */}
        {watermark && (
          <text
            x={padL + plotW / 2}
            y={padT + priceH / 2 + 4}
            textAnchor="middle"
            fontSize="24"
            fontWeight="700"
            fill="currentColor"
            opacity="0.05"
            style={{ fontFamily: "var(--font-display)", letterSpacing: "0.18em" }}
            pointerEvents="none"
          >
            BLACKVANT
          </text>
        )}

        {/* Volume bars */}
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
        <text
          x={padL - 4}
          y={volTop - 5}
          fontSize={9.5}
          fill="#8b949e"
          style={{ fontFamily: "var(--font-mono)" }}
          letterSpacing="0.08em"
          textAnchor="end"
        >
          VOLUME
        </text>

        {/* EMA overlays (clipped to the price plot area) */}
        <defs>
          <clipPath id="bv-price-clip">
            <rect x={padL} y={padT - 2} width={plotW} height={priceH + 4} />
          </clipPath>
        </defs>
        <g clipPath="url(#bv-price-clip)">
          <polyline
            points={emaLine(ema20)}
            fill="none"
            stroke="#00e5cc"
            strokeWidth={1.5}
            strokeOpacity={0.9}
            strokeLinejoin="round"
          />
          <polyline
            points={emaLine(ema50)}
            fill="none"
            stroke="#e2c07d"
            strokeWidth={1.5}
            strokeOpacity={0.85}
            strokeLinejoin="round"
          />
          {showEma200 && ema200 && (
            <polyline
              points={emaLine(ema200)}
              fill="none"
              stroke="#8b7bff"
              strokeWidth={1.3}
              strokeOpacity={0.75}
              strokeLinejoin="round"
              strokeDasharray="6 4"
            />
          )}
        </g>

        {/* Price lines (Entry, SL, TP) */}
        {priceLines && (
          <g clipPath="url(#bv-price-clip)">
            {priceLines.entry != null && (
              <g>
                <line
                  x1={padL}
                  x2={padL + plotW}
                  y1={y(priceLines.entry)}
                  y2={y(priceLines.entry)}
                  stroke="#00e5cc"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  opacity={0.8}
                />
                <text
                  x={padL + plotW + 6}
                  y={y(priceLines.entry) + 3.5}
                  fontSize={10}
                  fill="#00e5cc"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  Entry
                </text>
              </g>
            )}
            {priceLines.stopLoss != null && (
              <g>
                <line
                  x1={padL}
                  x2={padL + plotW}
                  y1={y(priceLines.stopLoss)}
                  y2={y(priceLines.stopLoss)}
                  stroke="#ff5c7a"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  opacity={0.8}
                />
                <text
                  x={padL + plotW + 6}
                  y={y(priceLines.stopLoss) + 3.5}
                  fontSize={10}
                  fill="#ff5c7a"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  SL
                </text>
              </g>
            )}
            {priceLines.takeProfit1 != null && (
              <g>
                <line
                  x1={padL}
                  x2={padL + plotW}
                  y1={y(priceLines.takeProfit1)}
                  y2={y(priceLines.takeProfit1)}
                  stroke="#10b981"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  opacity={0.8}
                />
                <text
                  x={padL + plotW + 6}
                  y={y(priceLines.takeProfit1) + 3.5}
                  fontSize={10}
                  fill="#10b981"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  TP1
                </text>
              </g>
            )}
            {priceLines.takeProfit2 != null && (
              <g>
                <line
                  x1={padL}
                  x2={padL + plotW}
                  y1={y(priceLines.takeProfit2)}
                  y2={y(priceLines.takeProfit2)}
                  stroke="#10b981"
                  strokeWidth={1.5}
                  strokeDasharray="8 4"
                  opacity={0.6}
                />
                <text
                  x={padL + plotW + 6}
                  y={y(priceLines.takeProfit2) + 3.5}
                  fontSize={10}
                  fill="#10b981"
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  TP2
                </text>
              </g>
            )}
          </g>
        )}

        {/* Candles */}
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
              <rect
                x={cx - bodyW / 2}
                y={top}
                width={bodyW}
                height={h}
                fill={isUp ? color : "#ff5c7a"}
                rx={0.6}
              />
            </g>
          );
        })}

        {/* Signal markers */}
        {signalMarkers.map((marker, idx) => {
          const cx = x(
            candles.findIndex((c) => c.time >= marker.time)
          );
          if (cx < padL || cx > padL + plotW) return null;
          const cy = y(marker.price);
          const isBuy = marker.type === "buy";
          const isSell = marker.type === "sell";
          return (
            <g key={`signal-${idx}`} pointerEvents="none">
              <path
                d={`M${cx} ${cy - 12} L${cx - 6} ${cy + 2} L${cx + 6} ${cy + 2} Z`}
                fill={isBuy ? "#00e5cc" : isSell ? "#ff5c7a" : "#e2c07d"}
                opacity={0.9}
              />
              <text
                x={cx}
                y={cy - 16}
                textAnchor="middle"
                fontSize={9}
                fontWeight={600}
                fill={isBuy ? "#00e5cc" : isSell ? "#ff5c7a" : "#e2c07d"}
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {marker.label}
              </text>
            </g>
          );
        })}

        {/* Last price line */}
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
          <text
            x={labelW / 2}
            y={13}
            textAnchor="middle"
            fontSize={10.5}
            fontWeight={700}
            fill="#030405"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {lastLabel}
          </text>
        </g>

        {/* Time labels */}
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

        {/* Crosshair */}
        {hover !== null && hover < n && (
          <g pointerEvents="none">
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={padT}
              y2={height - padB}
              stroke="rgba(255,255,255,0.28)"
              strokeDasharray="3 3"
            />
            <line
              x1={padL}
              x2={padL + plotW}
              y1={y(candles[hover].close)}
              y2={y(candles[hover].close)}
              stroke="rgba(255,255,255,0.18)"
              strokeDasharray="3 3"
            />
            <circle cx={x(hover)} cy={y(candles[hover].close)} r={3} fill="#fff" />
          </g>
        )}
      </svg>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-5 px-1 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-mint" /> EMA 20
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-amber" /> EMA 50
        </span>
        {showEma200 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-violet" style={{ borderRadius: "2px" }} /> EMA 200
          </span>
        )}
        <span className="ml-auto hidden text-faint sm:inline">Hover the chart to inspect candles</span>
      </div>
    </div>
  );
}