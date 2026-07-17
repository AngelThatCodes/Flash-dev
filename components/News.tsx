"use client";

import { C } from "@/lib/theme";
import type { Analysis } from "@/lib/types";

const toneColor = (t: string) => (t === "POS" ? C.green : t === "NEG" ? C.red : C.muted);
const toneMark = (t: string) => (t === "POS" ? "▲" : t === "NEG" ? "▼" : "▪");

export function News({ d }: { d: Analysis }) {
  if (!(d.news || []).length)
    return <div style={{ fontSize: 12, color: C.muted }}>:: no recent headlines returned</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {d.news.map((n, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            gap: 10,
            alignItems: "baseline",
            padding: "9px 0",
            borderTop: i === 0 ? "none" : `1px solid ${C.grid}`,
          }}
        >
          <span style={{ color: toneColor(n.tone), fontSize: 10, width: 12 }}>{toneMark(n.tone)}</span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13, lineHeight: 1.5 }}>{n.headline}</div>
            <div style={{ fontSize: 10, color: C.muted, letterSpacing: "0.08em", marginTop: 3 }}>
              {n.source}
              {n.when ? ` · ${n.when}` : ""}
            </div>
          </div>
        </div>
      ))}
      <div style={{ fontSize: 10, color: C.muted, marginTop: 8 }}>
        :: headlines gathered by the agent via web search — verify before acting
      </div>
    </div>
  );
}
