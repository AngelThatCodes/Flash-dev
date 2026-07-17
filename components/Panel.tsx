"use client";

import { C, MONO } from "@/lib/theme";

/* Collapsible workspace module. Every research section renders inside one:
   expanded = full panel; collapsed = slim clickable title bar. Content stays
   mounted either way so switching focus is instant — no refetch, no re-render. */
export function Panel({
  title,
  collapsed,
  onToggle,
  onFocus,
  extra,
  children,
}: {
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  onFocus: () => void;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.border}` }}>
      <div
        onClick={() => (collapsed ? onFocus() : onToggle())}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          padding: "11px 18px",
          cursor: "pointer",
          userSelect: "none",
          borderBottom: collapsed ? "none" : `1px solid ${C.border}`,
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: "0.16em",
            color: collapsed ? C.muted : C.amber,
            textTransform: "uppercase",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              background: collapsed ? C.muted : C.amber,
              display: "inline-block",
            }}
          />
          {title}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {!collapsed && extra}
          <span
            style={{
              fontFamily: MONO,
              fontSize: 13,
              fontWeight: 700,
              color: C.muted,
              width: 18,
              textAlign: "center",
            }}
          >
            {collapsed ? "+" : "–"}
          </span>
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateRows: collapsed ? "0fr" : "1fr",
          transition: "grid-template-rows 0.18s ease",
        }}
      >
        <div style={{ overflow: "hidden", minHeight: 0 }}>
          <div style={{ padding: "14px 18px 16px" }}>{children}</div>
        </div>
      </div>
    </div>
  );
}
