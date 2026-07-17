"use client";

import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { C, MONO, fmt, pct } from "@/lib/theme";
import type { Analysis } from "@/lib/types";
import { PanelTitle, ChartTip } from "./ui";

export function Projections({ d }: { d: Analysis }) {
  const projData = [
    { period: "Now", bear: d.currentPrice, base: d.currentPrice, bull: d.currentPrice },
    {
      period: "5Y",
      bear: d.projections.fiveYear.bear,
      base: d.projections.fiveYear.base,
      bull: d.projections.fiveYear.bull,
    },
    {
      period: "10Y",
      bear: d.projections.tenYear.bear,
      base: d.projections.tenYear.base,
      bull: d.projections.tenYear.bull,
    },
  ];

  const scenarioRows = [
    { h: "5-YEAR", ...d.projections.fiveYear },
    { h: "10-YEAR", ...d.projections.tenYear },
  ];

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
      <PanelTitle>Price projection — 5 & 10 year scenarios</PanelTitle>
      <div style={{ width: "100%", height: 260 }}>
        <ResponsiveContainer>
          <ComposedChart data={projData} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis
              dataKey="period"
              tick={{ fill: C.muted, fontSize: 11, fontFamily: MONO }}
              tickLine={false}
              axisLine={{ stroke: C.border }}
            />
            <YAxis
              tick={{ fill: C.muted, fontSize: 10, fontFamily: MONO }}
              tickLine={false}
              axisLine={false}
              width={54}
            />
            <Tooltip content={<ChartTip />} />
            <Legend wrapperStyle={{ fontSize: 11, fontFamily: MONO }} />
            <Line type="monotone" dataKey="bull" name="Bull" stroke={C.green} strokeWidth={2} dot={{ r: 3 }} />
            <Line
              type="monotone"
              dataKey="base"
              name="Base"
              stroke={C.amber}
              strokeWidth={2}
              strokeDasharray="6 3"
              dot={{ r: 3 }}
            />
            <Line type="monotone" dataKey="bear" name="Bear" stroke={C.red} strokeWidth={2} dot={{ r: 3 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* scenario table */}
      <div style={{ marginTop: 12, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr style={{ color: C.muted, textAlign: "left", letterSpacing: "0.1em" }}>
              {["HORIZON", "BEAR", "BASE", "BULL", "PROJ. REVENUE", "REV Δ"].map((h) => (
                <th
                  key={h}
                  style={{
                    padding: "8px 10px",
                    borderBottom: `1px solid ${C.border}`,
                    fontSize: 10,
                    fontWeight: 500,
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scenarioRows.map((r) => (
              <tr key={r.h}>
                <td style={{ padding: "10px", color: C.amber, fontWeight: 700 }}>{r.h}</td>
                <td style={{ padding: "10px", color: C.red }}>{fmt(r.bear)}</td>
                <td style={{ padding: "10px", color: C.text }}>{fmt(r.base)}</td>
                <td style={{ padding: "10px", color: C.green }}>{fmt(r.bull)}</td>
                <td style={{ padding: "10px" }}>{r.revenueBase}</td>
                <td
                  style={{
                    padding: "10px",
                    color: r.revenueChangePct >= 0 ? C.green : C.red,
                    fontWeight: 600,
                  }}
                >
                  {pct(r.revenueChangePct)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
