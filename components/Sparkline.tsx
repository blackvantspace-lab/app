import { cn } from "@/lib/format";

interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  positive?: boolean;
  /** Use up/down colors from the data itself instead of `positive`. */
  autoColor?: boolean;
  className?: string;
  strokeWidth?: number;
}

export function Sparkline({
  data,
  width = 120,
  height = 36,
  positive,
  autoColor = false,
  className,
  strokeWidth = 1.6,
}: SparklineProps) {
  if (!data || data.length < 2) {
    return <svg width={width} height={height} className={className} aria-hidden="true" />;
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pad = 2;
  const stepX = (width - pad * 2) / (data.length - 1);
  const points = data.map((v, i) => {
    const x = pad + i * stepX;
    const y = pad + (1 - (v - min) / span) * (height - pad * 2);
    return [Number(x.toFixed(2)), Number(y.toFixed(2))] as const;
  });
  const line = points.map(([x, y]) => `${x},${y}`).join(" ");
  const area = `${pad},${height} ${line} ${width - pad},${height}`;
  const isUp = autoColor ? data[data.length - 1] >= data[0] : (positive ?? true);
  const color = isUp ? "#3dffa2" : "#ff5c7a";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn("overflow-visible", className)}
      aria-hidden="true"
    >
      <polygon points={area} fill={color} fillOpacity={0.09} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
