"use client";

import { C, MONO, fmt } from "@/lib/theme";

/* Small shared building blocks used across panels */

export function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  tone?: "up" | "down";
}) {
  return (
    <div
      style={{
        background: C.panelSoft,
        border: `1px solid ${C.border}`,
        padding: "10px 14px",
        minWidth: 0,
      }}
    >
      <div
        style={{
          fontSize: 10,
          letterSpacing: "0.12em",
          color: C.muted,
          textTransform: "uppercase",
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 16,
          marginTop: 4,
          fontWeight: 600,
          color: tone === "up" ? C.green : tone === "down" ? C.red : C.text,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {value}
      </div>
    </div>
  );
}

export function PanelTitle({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 11,
        letterSpacing: "0.16em",
        color: C.amber,
        textTransform: "uppercase",
        marginBottom: 12,
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      <span
        style={{ width: 8, height: 8, background: C.amber, display: "inline-block" }}
      />
      {children}
    </div>
  );
}

type TipPayload = { name?: string; value?: number | string; color?: string };

export function ChartTip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TipPayload[];
  label?: string;
}) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      style={{
        background: "#050809",
        border: `1px solid ${C.border}`,
        padding: "8px 12px",
        fontFamily: MONO,
        fontSize: 12,
        color: C.text,
      }}
    >
      <div style={{ color: C.muted, marginBottom: 4 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color }}>
          {p.name}: {fmt(Number(p.value))}
        </div>
      ))}
    </div>
  );
}

export function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        background: on ? C.amber : "transparent",
        color: on ? "#0A0E12" : C.muted,
        border: `1px solid ${on ? C.amber : C.border}`,
        fontFamily: MONO,
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.12em",
        padding: "6px 12px",
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}
