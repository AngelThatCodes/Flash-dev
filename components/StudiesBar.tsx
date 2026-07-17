"use client";

import { C } from "@/lib/theme";
import { Chip } from "./ui";

export type VolMode = "day" | "month";

export function StudiesBar({
  showVolume,
  onToggleVolume,
  showVolMatrix,
  onToggleVolMatrix,
  volMode,
  onVolModeChange,
}: {
  showVolume: boolean;
  onToggleVolume: () => void;
  showVolMatrix: boolean;
  onToggleVolMatrix: () => void;
  volMode: VolMode;
  onVolModeChange: (m: VolMode) => void;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        flexWrap: "wrap",
        background: C.panelSoft,
        border: `1px solid ${C.border}`,
        padding: "10px 14px",
      }}
    >
      <span style={{ fontSize: 10, letterSpacing: "0.16em", color: C.muted }}>STUDIES ::</span>
      <Chip on={showVolume} onClick={onToggleVolume}>
        VOLUME
      </Chip>
      <Chip on={showVolMatrix} onClick={onToggleVolMatrix}>
        3D VOLATILITY
      </Chip>
      {showVolMatrix && (
        <span style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" }}>
          <span style={{ fontSize: 10, letterSpacing: "0.12em", color: C.muted }}>GRANULARITY:</span>
          <Chip on={volMode === "day"} onClick={() => onVolModeChange("day")}>
            DAY
          </Chip>
          <Chip on={volMode === "month"} onClick={() => onVolModeChange("month")}>
            MONTH
          </Chip>
        </span>
      )}
    </div>
  );
}
