"use client";

import { C, fmt, pct } from "@/lib/theme";

export type HistoryApiRow = {
  id: number;
  createdAt: string;
  priceAtCall: number;
  recommendation: string;
  conviction: string | null;
  entry: number | null;
  target: number | null;
  intrinsic: number | null;
  pnlPct: number | null;
};

const recColor = (r: string) => (r === "LONG" ? C.green : r === "SHORT" ? C.red : C.amber);

/* Bare content — rendered inside a workspace Panel. Every saved run for the
   current ticker; click one to re-open that read exactly as it was. */
export function History({
  rows,
  activeId,
  onOpen,
}: {
  rows: HistoryApiRow[];
  activeId: number | null;
  onOpen: (id: number) => void;
}) {
  if (!rows.length)
    return (
      <div style={{ fontSize: 12, color: C.muted }}>
        :: first read on this ticker — it was saved just now; future runs will stack up here
      </div>
    );

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <thead>
          <tr style={{ color: C.muted, textAlign: "left", letterSpacing: "0.1em" }}>
            {["WHEN", "CALL", "CONV", "PRICE @ CALL", "ENTRY", "TARGET", "INTRINSIC", "P&L SINCE"].map((h) => (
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
          {rows.map((r) => (
            <tr
              key={r.id}
              onClick={() => onOpen(r.id)}
              style={{
                cursor: "pointer",
                background: r.id === activeId ? C.panelSoft : "transparent",
              }}
            >
              <td style={{ padding: "10px", color: r.id === activeId ? C.amber : C.text }}>
                {r.createdAt.slice(0, 16).replace("T", " ")}
              </td>
              <td style={{ padding: "10px", color: recColor(r.recommendation), fontWeight: 700 }}>
                {r.recommendation}
              </td>
              <td style={{ padding: "10px", color: C.muted }}>{r.conviction ?? "—"}</td>
              <td style={{ padding: "10px" }}>{fmt(r.priceAtCall)}</td>
              <td style={{ padding: "10px" }}>{r.entry !== null ? fmt(r.entry) : "—"}</td>
              <td style={{ padding: "10px" }}>{r.target !== null ? fmt(r.target) : "—"}</td>
              <td style={{ padding: "10px" }}>{r.intrinsic !== null ? fmt(r.intrinsic) : "—"}</td>
              <td
                style={{
                  padding: "10px",
                  fontWeight: 700,
                  color: r.pnlPct === null ? C.muted : r.pnlPct >= 0 ? C.green : C.red,
                }}
              >
                {r.pnlPct === null ? "—" : pct(r.pnlPct)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
