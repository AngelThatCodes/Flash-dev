"use client";

import {
  ComposedChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { C, MONO } from "@/lib/theme";
import type { Analysis } from "@/lib/types";
import { PanelTitle, ChartTip } from "./ui";

export function PriceChart({ d }: { d: Analysis }) {
  // dense daily series (Phase 1, real closes) vs the agent's sparse 8 points
  const dense = d.history.length > 40;
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
      <PanelTitle>Price history — {dense ? "2 years · daily closes" : "5 years"}</PanelTitle>
      <div style={{ width: "100%", height: 280 }}>
        <ResponsiveContainer>
          <ComposedChart data={d.history} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={C.amber} stopOpacity={0.35} />
                <stop offset="100%" stopColor={C.amber} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis
              dataKey="period"
              tick={{ fill: C.muted, fontSize: 10, fontFamily: MONO }}
              tickLine={false}
              axisLine={{ stroke: C.border }}
              minTickGap={dense ? 70 : 5}
            />
            <YAxis
              tick={{ fill: C.muted, fontSize: 10, fontFamily: MONO }}
              tickLine={false}
              axisLine={false}
              domain={["auto", "auto"]}
              width={54}
            />
            <Tooltip content={<ChartTip />} />
            <ReferenceLine
              y={d.week52High}
              stroke={C.green}
              strokeDasharray="4 4"
              label={{ value: "52W HIGH", fill: C.green, fontSize: 9, fontFamily: MONO, position: "insideTopRight" }}
            />
            <ReferenceLine
              y={d.week52Low}
              stroke={C.red}
              strokeDasharray="4 4"
              label={{ value: "52W LOW", fill: C.red, fontSize: 9, fontFamily: MONO, position: "insideBottomRight" }}
            />
            <ReferenceLine
              y={d.intrinsicValue}
              stroke="#5BA8FF"
              strokeDasharray="2 6"
              label={{ value: "INTRINSIC", fill: "#5BA8FF", fontSize: 9, fontFamily: MONO, position: "insideTopLeft" }}
            />
            <Area
              type="monotone"
              dataKey="price"
              name="Price"
              stroke={C.amber}
              strokeWidth={2}
              fill="url(#pg)"
              dot={dense ? false : { r: 2, fill: C.amber }}
              activeDot={{ r: 3, fill: C.amber }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
