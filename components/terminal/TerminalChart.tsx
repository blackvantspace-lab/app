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
  height = 560,
  showEma200 = false,
  watermark = true,
  signalMarkers = [],
  priceLines,
}: TerminalChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const n = candles.length;

  const geo = useMemo(() => {
    const padL = 60;
    const padR = 84;
    const padT = 8;
    const padB = 24;
    // Volume pane: 20% of height, tight gap (4px)
    const volRatio = 0.20;
    const gap = 4;
    const volH = Math.round(height * volRatio);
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

    // 5 horizontal grid levels (6 divisions)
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
      {/* OHLC readout - top left, tabular-nums */}
      <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[11px] font-mono tabular-nums">
        <span className="text-muted">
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
        {/* ===== BACKGROUND: Fine grid pattern (both horizontal + vertical) ===== */}
        <defs>
          <pattern id="grid-pattern" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect x={padL} y={padT} width={plotW} height={priceH} fill="url(#grid-pattern)" />
        <rect x={padL} y={volTop} width={plotW} height={volH} fill="url(#grid-pattern)" opacity="0.3" />

        {/* ===== HORIZONTAL GRID LINES + RIGHT AXIS PRICE LABELS ===== */}
        {gridPrices.map((p) => (
          <g key={p}>
            <line
              x1={padL}
              x2={padL + plotW}
              y1={y(p)}
              y2={y(p)}
              stroke="rgba(255,255,255,0.04)"
              strokeWidth="0.5"
              strokeDasharray="2 4"
            />
            {/* Right axis price label - colored by direction vs last close */}
            <text
              x={padL + plotW + 8}
              y={y(p) + 3.5}
              fontSize={10}
              fill={p > last.close ? "#00e5cc" : p < last.close ? "#ff5c7a" : "#8b949e"}
              fontWeight={p === gridPrices[2] ? 600 : 400}
              style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
            >
              {formatPrice(p, ad, prefix)}
            </text>
          </g>
        ))}

        {/* ===== WATERMARK: Emblem + Wordmark, very subtle ===== */}
        {watermark && (
          <g opacity="0.045" pointerEvents="none">
            {/* Centered in price pane */}
            <text
              x={padL + plotW / 2}
              y={padT + priceH / 2 + 6}
              textAnchor="middle"
              fontSize="22"
              fontWeight="700"
              fill="currentColor"
              style={{ fontFamily: "var(--font-display)", letterSpacing: "0.18em" }}
            >
              BLACKVANT
            </text>
          </g>
        )}

        {/* ===== VOLUME PANE (tight below candles) ===== */}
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
              opacity={hover === i ? 0.85 : 0.22}
            />
          );
        })}
        {/* VOLUME label - top-left of volume pane */}
        <text
          x={padL - 2}
          y={volTop - 3}
          fontSize={8.5}
          fill="#7d8895"
          style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.1em", fontVariantNumeric: "tabular-nums" }}
          textAnchor="end"
        >
          VOL
        </text>

        {/* ===== EMA OVERLAYS (clipped to price plot area) ===== */}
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
            strokeWidth={1.4}
            strokeOpacity={0.95}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            points={emaLine(ema50)}
            fill="none"
            stroke="#e2c07d"
            strokeWidth={1.4}
            strokeOpacity={0.9}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {showEma200 && ema200 && (
            <polyline
              points={emaLine(ema200)}
              fill="none"
              stroke="#8b7bff"
              strokeWidth={1.2}
              strokeOpacity={0.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray="6 4"
            />
          )}
        </g>

        {/* ===== PRICE LINES (Entry, SL, TP) ===== */}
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
                  strokeWidth={1.3}
                  strokeDasharray="4 4"
                  opacity={0.85}
                />
                <text
                  x={padL + plotW + 6}
                  y={y(priceLines.entry) + 3.5}
                  fontSize={9.5}
                  fill="#00e5cc"
                  fontWeight={600}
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
                  strokeWidth={1.3}
                  strokeDasharray="4 4"
                  opacity={0.85}
                />
                <text
                  x={padL + plotW + 6}
                  y={y(priceLines.stopLoss) + 3.5}
                  fontSize={9.5}
                  fill="#ff5c7a"
                  fontWeight={600}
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
                  strokeWidth={1.3}
                  strokeDasharray="4 4"
                  opacity={0.85}
                />
                <text
                  x={padL + plotW + 6}
                  y={y(priceLines.takeProfit1) + 3.5}
                  fontSize={9.5}
                  fill="#10b981"
                  fontWeight={600}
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
                  strokeWidth={1.3}
                  strokeDasharray="8 4"
                  opacity={0.65}
                />
                <text
                  x={padL + plotW + 6}
                  y={y(priceLines.takeProfit2) + 3.5}
                  fontSize={9.5}
                  fill="#10b981"
                  fontWeight={600}
                  style={{ fontFamily: "var(--font-mono)" }}
                >
                  TP2
                </text>
              </g>
            )}
          </g>
        )}

        {/* ===== CANDLESTICKS ===== */}
        {candles.map((c, i) => {
          const isUp = c.close >= c.open;
          const color = isUp ? "#00e5cc" : "#ff5c7a";
          const cx = x(i);
          const top = y(Math.max(c.open, c.close));
          const bottom = y(Math.min(c.open, c.close));
          const h = Math.max(1.1, bottom - top);
          return (
            <g key={c.time} opacity={hover === null || hover === i ? 1 : 0.5}>
              <line x1={cx} x2={cx} y1={y(c.high)} y2={y(c.low)} stroke={color} strokeWidth={1.1} />
              <rect
                x={cx - bodyW / 2}
                y={top}
                width={bodyW}
                height={h}
                fill={isUp ? color : "#ff5c7a"}
                rx={0.5}
              />
            </g>
          );
        })}

        {/* ===== SIGNAL MARKERS ===== */}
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
                d={`M${cx} ${cy - 10} L${cx - 5} ${cy + 2} L${cx + 5} ${cy + 2} Z`}
                fill={isBuy ? "#00e5cc" : isSell ? "#ff5c7a" : "#e2c07d"}
                opacity={0.95}
              />
              <text
                x={cx}
                y={cy - 14}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={600}
                fill={isBuy ? "#00e5cc" : isSell ? "#ff5c7a" : "#e2c07d"}
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {marker.label}
              </text>
            </g>
          );
        })}

        {/* ===== LAST PRICE LINE + LABEL ===== */}
        <line
          x1={padL}
          x2={padL + plotW}
          y1={y(last.close)}
          y2={y(last.close)}
          stroke={lastUp ? "#00e5cc" : "#ff5c7a"}
          strokeWidth={1}
          strokeDasharray="4 4"
          opacity={0.8}
        />
        <g transform={`translate(${padL + plotW + 4}, ${chipY})`}>
          <rect width={labelW} height={18} rx={3} fill={lastUp ? "#00e5cc" : "#ff5c7a"} />
          <text
            x={labelW / 2}
            y={12.5}
            textAnchor="middle"
            fontSize={10}
            fontWeight={700}
            fill="#030405"
            style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
          >
            {lastLabel}
          </text>
        </g>

        {/* ===== TIME LABELS (bottom axis) ===== */}
        {timeIdx.map((i) => (
          <text
            key={`t-${i}`}
            x={x(i)}
            y={height - 5}
            textAnchor="middle"
            fontSize={9.5}
            fill="#7d8895"
            style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
          >
            {isIntraday ? TIME_FMT.format(candles[i].time) : DATE_FMT.format(candles[i].time)}
          </text>
        ))}

        {/* ===== CROSSHAIR ===== */}
        {hover !== null && hover < n && (
          <g pointerEvents="none">
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={padT}
              y2={height - padB}
              stroke="rgba(255,255,255,0.25)"
              strokeWidth={0.5}
              strokeDasharray="2 3"
            />
            <line
              x1={padL}
              x2={padL + plotW}
              y1={y(candles[hover].close)}
              y2={y(candles[hover].close)}
              stroke="rgba(255,255,255,0.15)"
              strokeWidth={0.5}
              strokeDasharray="2 3"
            />
            <circle cx={x(hover)} cy={y(candles[hover].close)} r={2.5} fill="#fff" opacity={0.9} />
          </g>
        )}
      </svg>

      {/* ===== BOTTOM LEGEND: EMA indicators ===== */}
      <div className="mt-1.5 flex flex-wrap items-center gap-4 px-1 text-[10px] text-muted font-mono tabular-nums">
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-3.5 rounded bg-mint" /> EMA 20
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-3.5 rounded bg-amber" /> EMA 50
        </span>
        {showEma200 && (
          <span className="inline-flex items-center gap-1">
            <span className="h-0.5 w-3.5 rounded bg-violet" style={{ borderRadius: "1px" }} /> EMA 200
          </span>
        )}
        <span className="ml-auto hidden text-faint sm:inline">Hover for crosshair</span>
      </div>
    </div>
  );
}