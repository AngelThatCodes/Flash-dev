"use client";

import { C, fmt } from "@/lib/theme";
import type { Analysis } from "@/lib/types";
import { PanelTitle } from "./ui";

export function RangeBar({ d }: { d: Analysis }) {
  const rangePos =
    d.week52High > d.week52Low
      ? ((d.currentPrice - d.week52Low) / (d.week52High - d.week52Low)) * 100
      : 50;

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
      <PanelTitle>Position in 52-week range</PanelTitle>
      <div style={{ position: "relative", height: 6, background: C.grid, margin: "18px 0 6px" }}>
        <div
          style={{
            position: "absolute",
            left: `${Math.min(98, Math.max(0, rangePos))}%`,
            top: -5,
            width: 4,
            height: 16,
            background: C.amber,
          }}
        />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.muted }}>
        <span>LOW {fmt(d.week52Low)}</span>
        <span style={{ color: C.amber }}>{rangePos.toFixed(0)}% of range</span>
        <span>HIGH {fmt(d.week52High)}</span>
      </div>
    </div>
  );
}
