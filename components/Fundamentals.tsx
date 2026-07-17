"use client";

import { C } from "@/lib/theme";
import type { Analysis } from "@/lib/types";

const num = (v: number | null, d = 2) =>
  v === null || v === undefined || isNaN(v) ? "—" : Number(v).toFixed(d);

export function Fundamentals({ d }: { d: Analysis }) {
  const f = d.fundamentals;
  const rows: [string, string][] = [
    ["Enterprise value", f.enterpriseValue || "—"],
    ["EV / EBITDA", num(f.evToEbitda, 1)],
    ["Forward P/E", num(f.forwardPE, 1)],
    ["Trailing P/E", num(f.trailingPE, 1)],
    ["PEG ratio", num(f.pegRatio)],
    ["Price / Book", num(f.priceToBook)],
    ["Price / Sales", num(f.priceToSales)],
    ["Beta", num(f.beta)],
    ["EPS (TTM)", f.epsTTM === null ? "—" : `$${num(f.epsTTM)}`],
    ["Dividend yield", f.dividendYieldPct === null ? "—" : `${num(f.dividendYieldPct)}%`],
  ];
  return (
    <div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          columnGap: 28,
        }}
      >
        {rows.map(([label, value], i) => (
          <div
            key={label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              padding: "8px 0",
              borderTop: i < 2 ? "none" : `1px solid ${C.grid}`,
              fontSize: 12,
            }}
          >
            <span style={{ color: C.muted, letterSpacing: "0.06em" }}>{label}</span>
            <span style={{ color: C.text, fontWeight: 600 }}>{value}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 10, color: C.muted, marginTop: 10 }}>
        :: agent-researched via web search; may lag filings — real fundamentals feed planned (Phase 2)
      </div>
    </div>
  );
}
