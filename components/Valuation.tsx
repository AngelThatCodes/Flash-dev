"use client";

import { C, fmt, pct } from "@/lib/theme";
import type { Analysis } from "@/lib/types";
import { PanelTitle, Stat } from "./ui";

export function Valuation({ d }: { d: Analysis }) {
  const ivGap = ((d.intrinsicValue - d.currentPrice) / d.currentPrice) * 100;

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
      <PanelTitle>Valuation — reverse DCF</PanelTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
        <Stat label="Intrinsic value" value={fmt(d.intrinsicValue)} tone={ivGap >= 0 ? "up" : "down"} />
        <Stat label="vs. price" value={pct(ivGap)} tone={ivGap >= 0 ? "up" : "down"} />
        <Stat label="Market-implied growth" value={pct(d.impliedGrowthPct)} />
        <Stat
          label="Actual rev growth"
          value={pct(d.revenueGrowthPct)}
          tone={d.revenueGrowthPct >= 0 ? "up" : "down"}
        />
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.7 }}>{d.valuationSummary}</div>
      <div style={{ marginTop: 14, borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
        <div style={{ fontSize: 10, letterSpacing: "0.14em", color: C.red, marginBottom: 8 }}>
          KEY RISKS
        </div>
        {(d.risks || []).map((r, i) => (
          <div key={i} style={{ fontSize: 12, color: C.muted, marginBottom: 6 }}>
            <span style={{ color: C.red, marginRight: 8 }}>▸</span>
            {r}
          </div>
        ))}
      </div>
    </div>
  );
}
