"use client";

import { C, MONO } from "@/lib/theme";

/* Radial dial, like a terminal instrument */
export function Gauge({
  label,
  value,
  max,
  display,
}: {
  label: string;
  value: number;
  max: number;
  display: string;
}) {
  const cx = 70,
    cy = 74,
    r = 54;
  const start = -210,
    end = 30; // 240° sweep
  const t = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const ang = start + (end - start) * t;
  const polar = (a: number) => {
    const rad = (a * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const arc = (a0: number, a1: number, color: string, w: number) => {
    const [x0, y0] = polar(a0);
    const [x1, y1] = polar(a1);
    const large = a1 - a0 > 180 ? 1 : 0;
    return (
      <path
        d={`M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`}
        stroke={color}
        strokeWidth={w}
        fill="none"
        strokeLinecap="round"
      />
    );
  };
  return (
    <div
      style={{
        background: C.panelSoft,
        border: `1px solid ${C.border}`,
        padding: "12px 10px 6px",
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontSize: 10,
          letterSpacing: "0.12em",
          color: C.muted,
          textTransform: "uppercase",
          marginBottom: 2,
        }}
      >
        {label}
      </div>
      <svg width="140" height="98" viewBox="0 0 140 98" style={{ maxWidth: "100%" }}>
        {arc(start, end, C.grid, 8)}
        {t > 0.01 && arc(start, ang, C.amber, 8)}
        <text x={cx} y={cy - 2} textAnchor="middle" fill={C.text} fontSize="17" fontWeight="700" fontFamily={MONO}>
          {display}
        </text>
        <text x={cx - r} y={94} textAnchor="middle" fill={C.muted} fontSize="9" fontFamily={MONO}>
          0
        </text>
        <text x={cx + r} y={94} textAnchor="middle" fill={C.muted} fontSize="9" fontFamily={MONO}>
          {max >= 1000 ? Math.round(max).toLocaleString() : Math.round(max)}
        </text>
      </svg>
    </div>
  );
}
