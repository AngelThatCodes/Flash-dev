"use client";

import { C } from "@/lib/theme";
import { Chip } from "./ui";

export type VolMode = "day" | "month";

export type Section = { id: string; label: string };

/* Sticky section nav — the workspace switchboard. One click focuses a
   section (expands it, minimizes the rest); ALL restores the full board. */
export function StudiesBar({
  sections,
  collapsed,
  onFocus,
  onAll,
}: {
  sections: Section[];
  collapsed: Record<string, boolean>;
  onFocus: (id: string) => void;
  onAll: () => void;
}) {
  const expandedIds = sections.filter((s) => !collapsed[s.id]).map((s) => s.id);
  const allOn = expandedIds.length === sections.length;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        flexWrap: "wrap",
        background: C.panelSoft,
        border: `1px solid ${C.border}`,
        padding: "10px 14px",
        position: "sticky",
        top: 8,
        zIndex: 2,
      }}
    >
      <span style={{ fontSize: 10, letterSpacing: "0.16em", color: C.muted }}>VIEWS ::</span>
      <Chip on={allOn} onClick={onAll}>
        ALL
      </Chip>
      {sections.map((s) => (
        <Chip
          key={s.id}
          on={!allOn && expandedIds.length === 1 && expandedIds[0] === s.id}
          onClick={() => onFocus(s.id)}
        >
          {s.label}
        </Chip>
      ))}
    </div>
  );
}
