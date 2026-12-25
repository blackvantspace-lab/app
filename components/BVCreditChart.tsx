"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { cn } from "@/lib/format";

const BV_CREDIT_GOLD = "#F0B90B"; // BVcredit — gold
const AFFILIATE_CYAN = "#00E5CC"; // Affiliate commission — cyan
const CHART_BG = "#07090B";

interface BVCreditPoint {
  name: string;
  /** Running BVcredit balance (gold line). */
  bvcredit: number;
  /** Daily affiliate commission (cyan line). */
  commission: number;
}

interface BVCreditChartProps {
  /** Chart data. Falls back to deterministic sample data when empty. */
  data?: BVCreditPoint[];
  className?: string;
  height?: number;
}

const SAMPLE_DATA: BVCreditPoint[] = [
  { name: "Mon", bvcredit: 1200, commission: 300 },
  { name: "Tue", bvcredit: 1500, commission: 450 },
  { name: "Wed", bvcredit: 1100, commission: 200 },
  { name: "Thu", bvcredit: 1800, commission: 600 },
  { name: "Fri", bvcredit: 2100, commission: 750 },
  { name: "Sat", bvcredit: 1900, commission: 500 },
  { name: "Sun", bvcredit: 2400, commission: 900 },
];

/**
 * BVcredit + Affiliate commission area chart for the BVcredit dashboard /
 * affiliate page.
 *
 * - Recharts AreaChart wrapped in ResponsiveContainer (no heavy deps).
 * - BlackVant palette: #07090B background, white/10 border, gold BVcredit,
 *   cyan affiliate commission.
 * - TradingView Lightweight Charts (v5) is kept for all live price charts;
 *   Recharts is used ONLY for this BVcredit/commission summary chart.
 */
export function BVCreditChart({
  data = SAMPLE_DATA,
  className,
  height = 250,
}: BVCreditChartProps) {
  const chartData = data.length ? data : SAMPLE_DATA;

  return (
    <div className={cn("bg-[#07090B] border border-white/10 rounded-xl", className)}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={chartData} margin={{ top: 8, right: 14, bottom: 10, left: 6 }}>
          <defs>
            <linearGradient id="colorBvcredit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={BV_CREDIT_GOLD} stopOpacity="0.5" />
              <stop offset="100%" stopColor={BV_CREDIT_GOLD} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="colorCommission" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={AFFILIATE_CYAN} stopOpacity="0.5" />
              <stop offset="100%" stopColor={AFFILIATE_CYAN} stopOpacity="0" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff0d" vertical={false} />
          <XAxis
            dataKey="name"
            stroke="#94a3b8"
            tick={{ fontSize: 11, fill: "#94a3b8" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            stroke="#94a3b8"
            tick={{ fontSize: 11, fill: "#94a3b8" }}
            axisLine={false}
            tickLine={false}
            hide
          />
          <Tooltip
            contentStyle={{
              backgroundColor: CHART_BG,
              border: "1px solid #ffffff1a",
              borderRadius: 8,
              color: "#ffffff",
              fontSize: 12,
            }}
            itemStyle={{ color: "#ffffff", marginRight: 10 }}
            labelStyle={{ color: "#94a3b8", fontSize: 11 }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={34}
            iconType="circle"
            formatter={(value: string) =>
              value === "bvcredit"
                ? "BVcredit"
                : value === "commission"
                  ? "Affiliate Commission"
                  : value
            }
          />
          <Area
            type="monotone"
            dataKey="bvcredit"
            stroke={BV_CREDIT_GOLD}
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorBvcredit)"
          />
          <Area
            type="monotone"
            dataKey="commission"
            stroke={AFFILIATE_CYAN}
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorCommission)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
