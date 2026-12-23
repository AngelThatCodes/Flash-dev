"use client";

import { C, fmt, pct } from "@/lib/theme";
import type { Analysis } from "@/lib/types";
import { Stat } from "./ui";

/* Bare content — rendered inside a workspace Panel */
export function TradePlan({ d, nextEarnings }: { d: Analysis; nextEarnings?: string | null }) {
  const upside = ((d.targetPrice - d.currentPrice) / d.currentPrice) * 100;
  const daysToEarnings = nextEarnings
    ? Math.ceil((new Date(nextEarnings + "T00:00:00Z").getTime() - Date.now()) / 86400000)
    : null;

  return (
    <div>
      {daysToEarnings !== null && daysToEarnings >= 0 && daysToEarnings <= 21 && (
        <div
          style={{
            border: `1px solid ${C.amber}`,
            background: "rgba(25, 198, 172, 0.06)",
            color: C.amber,
            fontSize: 12,
            padding: "8px 12px",
            marginBottom: 12,
            letterSpacing: "0.04em",
          }}
        >
          ⚠ EARNINGS {nextEarnings} —{" "}
          {daysToEarnings === 0
            ? "today"
            : `${daysToEarnings} day${daysToEarnings === 1 ? "" : "s"} out`}
          {" "}(scheduled, may shift). Elevated gap risk around the print; size and stops accordingly.
        </div>
      )}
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
