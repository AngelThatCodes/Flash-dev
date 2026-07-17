"use client";

import { C, fmt, pct } from "@/lib/theme";
import type { Analysis } from "@/lib/types";
import { PanelTitle, Stat } from "./ui";

export function TradePlan({ d }: { d: Analysis }) {
  const rec = d.recommendation || "HOLD";
  const upside = ((d.targetPrice - d.currentPrice) / d.currentPrice) * 100;

  return (
    <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
      <PanelTitle>Trade plan — {rec.toLowerCase()} setup</PanelTitle>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 14 }}>
        <Stat label="Entry" value={fmt(d.entryPrice)} />
        <Stat label="Target" value={fmt(d.targetPrice)} tone={upside >= 0 ? "up" : "down"} />
        <Stat label="Stop" value={fmt(d.stopLoss)} tone="down" />
      </div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>
        Implied move to target:{" "}
        <span style={{ color: upside >= 0 ? C.green : C.red, fontWeight: 700 }}>{pct(upside)}</span>
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.7 }}>{d.rationale}</div>
      <div style={{ marginTop: 14 }}>
        {(d.keySignals || []).map((s, i) => (
          <div key={i} style={{ fontSize: 12, color: C.text, marginBottom: 6 }}>
            <span style={{ color: C.green, marginRight: 8 }}>▸</span>
            {s}
          </div>
        ))}
      </div>
    </div>
  );
}
