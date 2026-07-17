"use client";

import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { C, MONO, fmt, pct } from "@/lib/theme";
import type { Analysis } from "@/lib/types";
import { PanelTitle } from "./ui";
import { Gauge } from "./Gauge";

export function VolumeStudy({ d }: { d: Analysis }) {
  if ((d.volumeSeries || []).length === 0) return null;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(280px, 2.2fr) minmax(150px, 1fr) minmax(150px, 1fr)",
        gap: 18,
      }}
    >
      <div
        style={{
          background: C.panel,
          border: `1px solid ${C.border}`,
          padding: "16px 18px",
          minWidth: 0,
        }}
      >
        <PanelTitle>Volume — avg daily by month (M shares)</PanelTitle>
        <div style={{ width: "100%", height: 200 }}>
          <ResponsiveContainer>
            <BarChart data={d.volumeSeries} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis
                dataKey="p"
                tick={{ fill: C.muted, fontSize: 9, fontFamily: MONO }}
                tickLine={false}
                axisLine={{ stroke: C.border }}
              />
              <YAxis
                tick={{ fill: C.muted, fontSize: 9, fontFamily: MONO }}
                tickLine={false}
                axisLine={false}
                width={40}
              />
              <Tooltip
                cursor={{ fill: "#16202B" }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div
                      style={{
                        background: "#050809",
                        border: `1px solid ${C.border}`,
                        padding: "6px 10px",
                        fontFamily: MONO,
                        fontSize: 11,
                      }}
                    >
                      <span style={{ color: C.muted }}>{label}</span>{" "}
                      <span style={{ color: C.amber, fontWeight: 700 }}>
                        {Number(payload[0].value).toFixed(1)}M
                      </span>
                    </div>
                  ) : null
                }
              />
              <ReferenceLine
                y={d.avgVolume}
                stroke={C.amber}
                strokeDasharray="4 4"
                label={{ value: "AVG", fill: C.amber, fontSize: 9, fontFamily: MONO, position: "insideTopRight" }}
              />
              <Bar dataKey="v" name="Volume">
                {(d.volumeSeries || []).map((e, i) => (
                  <Cell key={i} fill={e.v >= d.avgVolume ? C.green : "#1D6B4C"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>
          Latest session:{" "}
          <span
            style={{
              color: d.latestVolume >= d.avgVolume ? C.green : C.red,
              fontWeight: 700,
            }}
          >
            {Number(d.latestVolume).toFixed(1)}M
          </span>{" "}
          ({d.avgVolume > 0 ? pct(((d.latestVolume - d.avgVolume) / d.avgVolume) * 100) : "—"} vs
          avg) — volume above average confirms moves; below-average volume weakens the signal.
        </div>
      </div>
      <Gauge label="All-time high" value={d.currentPrice} max={d.allTimeHigh} display={fmt(d.currentPrice, 0)} />
      <Gauge
        label="Average volume"
        value={d.avgVolume}
        max={d.maxVolume || d.avgVolume * 2}
        display={`${Number(d.avgVolume).toFixed(0)}M`}
      />
    </div>
  );
}
