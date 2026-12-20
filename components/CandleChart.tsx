"use client";

import { useMemo, useState } from "react";
import { cn, formatPct, formatPrice } from "@/lib/format";
import type { Candle } from "@/lib/types";

interface CandleChartProps {
  candles: Candle[];
  ema20: number[];
  ema50: number[];
  decimals: number;
  prefix?: string;
  height?: number;
}

const W = 800;

const DATE_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "2-digit", timeZone: "UTC" });
const TIME_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

function axisDecimals(decimals: number, range: number): number {
  if (range <= 0) return decimals;
  return Math.max(0, Math.min(decimals, Math.ceil(-Math.log10(range / 5)) + 1));
}

export function CandleChart({ candles, ema20, ema50, decimals, prefix = "", height = 380 }: CandleChartProps) {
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
      {/* OHLC readout */}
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
            <line x1={padL} x2={padL + plotW} y1={y(p)} y2={y(p)} stroke="rgba(255,255,255,0.055)" strokeDasharray="3 4" />
            {/* Hide axis labels that would collide with the last-price chip. */}
            {Math.abs(y(p) - lastY) > 22 && (
              <text x={padL + plotW + 10} y={y(p) + 3.5} fontSize={10.5} fill="#7a8799" style={{ fontFamily: "var(--font-mono)" }}>
                {formatPrice(p, ad, prefix)}
              </text>
            )}
          </g>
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
              fill={isUp ? "#3dffa2" : "#ff5c7a"}
              opacity={hover === i ? 0.75 : 0.28}
            />
          );
        })}
        <text x={padL} y={volTop - 5} fontSize={9.5} fill="#5f6c7e" style={{ fontFamily: "var(--font-mono)" }} letterSpacing="0.08em">
          VOLUME
        </text>

        {/* EMA overlays (clipped to the price plot area) */}
        <defs>
          <clipPath id="bv-price-clip">
            <rect x={padL} y={padT - 2} width={plotW} height={priceH + 4} />
          </clipPath>
        </defs>
        <g clipPath="url(#bv-price-clip)">
          <polyline points={emaLine(ema20)} fill="none" stroke="#3dffa2" strokeWidth={1.5} strokeOpacity={0.9} strokeLinejoin="round" />
          <polyline points={emaLine(ema50)} fill="none" stroke="#ffb454" strokeWidth={1.5} strokeOpacity={0.85} strokeLinejoin="round" />
        </g>

        {/* candles */}
        {candles.map((c, i) => {
          const isUp = c.close >= c.open;
          const color = isUp ? "#3dffa2" : "#ff5c7a";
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
          stroke={lastUp ? "#3dffa2" : "#ff5c7a"}
          strokeWidth={1}
          strokeDasharray="4 4"
          opacity={0.75}
        />
        <g transform={`translate(${padL + plotW + 4}, ${chipY})`}>
          <rect width={labelW} height={19} rx={4} fill={lastUp ? "#3dffa2" : "#ff5c7a"} />
          <text x={labelW / 2} y={13} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#04120b" style={{ fontFamily: "var(--font-mono)" }}>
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
            fill="#6c798c"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {isIntraday ? TIME_FMT.format(candles[i].time) : DATE_FMT.format(candles[i].time)}
          </text>
        ))}

        {/* crosshair */}
        {hover !== null && hover < n && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={height - padB} stroke="rgba(255,255,255,0.28)" strokeDasharray="3 3" />
            <line x1={padL} x2={padL + plotW} y1={y(candles[hover].close)} y2={y(candles[hover].close)} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(candles[hover].close)} r={3} fill="#fff" />
          </g>
        )}
      </svg>

      <div className="mt-2 flex items-center gap-5 px-1 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-mint" /> EMA 20
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-amber" /> EMA 50
        </span>
        <span className="ml-auto hidden text-faint sm:inline">Hover the chart to inspect candles</span>
      </div>
    </div>
  );
}
