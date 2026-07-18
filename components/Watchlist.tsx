"use client";

import { C, fmt, pct } from "@/lib/theme";

export type WatchApiRow = {
  ticker: string;
  addedAt: string;
  currentPrice: number | null;
  pnlPct: number | null;
  lastCall: {
    id: number;
    createdAt: string;
    priceAtCall: number;
    recommendation: string;
    conviction: string | null;
  } | null;
};

const recColor = (r: string) => (r === "LONG" ? C.green : r === "SHORT" ? C.red : C.amber);

const th: React.CSSProperties = {
  padding: "8px 10px",
  borderBottom: `1px solid ${C.border}`,
  fontSize: 10,
  fontWeight: 500,
  textAlign: "left",
  letterSpacing: "0.1em",
  color: C.muted,
};
const td: React.CSSProperties = { padding: "10px" };

/* The track record — every watched ticker, the agent's last call, and how
   that call has aged. Row click re-opens the saved read instantly. */
export function Watchlist({
  rows,
  onOpen,
  onRemove,
}: {
  rows: WatchApiRow[];
  onOpen: (row: WatchApiRow) => void;
  onRemove: (ticker: string) => void;
}) {
  if (!rows.length)
    return (
      <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.8 }}>
        :: watchlist empty — run a ticker, then hit + WATCH to start the track record
      </div>
    );

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <thead>
          <tr>
            {["TICKER", "CALL", "CONV", "CALLED", "PRICE @ CALL", "NOW", "P&L SINCE CALL", ""].map(
              (h) => (
                <th key={h} style={th}>
                  {h}
                </th>
              )
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.ticker}
              onClick={() => onOpen(r)}
              style={{ cursor: r.lastCall ? "pointer" : "default" }}
            >
              <td style={{ ...td, color: C.amber, fontWeight: 700, letterSpacing: "0.08em" }}>
                {r.ticker}
              </td>
              <td style={{ ...td, color: r.lastCall ? recColor(r.lastCall.recommendation) : C.muted, fontWeight: 700 }}>
                {r.lastCall?.recommendation ?? "—"}
              </td>
              <td style={{ ...td, color: C.muted }}>{r.lastCall?.conviction ?? "—"}</td>
              <td style={{ ...td, color: C.muted }}>
                {r.lastCall ? r.lastCall.createdAt.slice(0, 10) : "—"}
              </td>
              <td style={td}>{r.lastCall ? fmt(r.lastCall.priceAtCall) : "—"}</td>
              <td style={td}>{r.currentPrice !== null ? fmt(r.currentPrice) : "—"}</td>
              <td
                style={{
                  ...td,
                  fontWeight: 700,
                  color:
                    r.pnlPct === null ? C.muted : r.pnlPct >= 0 ? C.green : C.red,
                }}
              >
                {r.pnlPct === null ? "—" : pct(r.pnlPct)}
              </td>
              <td style={{ ...td, textAlign: "right" }}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(r.ticker);
                  }}
                  style={{
                    background: "transparent",
                    border: `1px solid ${C.border}`,
                    color: C.muted,
                    fontFamily: "inherit",
                    fontSize: 10,
                    padding: "3px 8px",
                    cursor: "pointer",
                    letterSpacing: "0.1em",
                  }}
                >
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ fontSize: 10, color: C.muted, marginTop: 8 }}>
        :: P&L is signed by call direction — a SHORT that fell reads positive. Click a row to
        re-open the saved read.
      </div>
    </div>
  );
}
