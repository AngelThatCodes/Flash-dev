"use client";

import { fmt } from "@/lib/theme";
import type { Analysis } from "@/lib/types";
import { Stat } from "./ui";

export function StatGrid({ d }: { d: Analysis }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
        gap: 10,
      }}
    >
      <Stat label="52W High" value={fmt(d.week52High)} />
      <Stat label="52W Low" value={fmt(d.week52Low)} />
      <Stat label="All-Time High" value={fmt(d.allTimeHigh)} />
      <Stat label="Market Cap" value={d.marketCap} />
      <Stat label="P/E" value={d.peRatio ?? "—"} />
      <Stat
        label="Revenue TTM"
        value={d.revenueTTM}
        tone={d.revenueGrowthPct >= 0 ? "up" : "down"}
      />
    </div>
  );
}
