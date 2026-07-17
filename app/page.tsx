"use client";

import { useMemo, useState } from "react";
import { C, MONO, fmt } from "@/lib/theme";
import type { Analysis, MarketData } from "@/lib/types";
import { Terminal } from "@/components/Terminal";
import { StatGrid } from "@/components/StatGrid";
import { RangeBar } from "@/components/RangeBar";
import { PriceChart } from "@/components/PriceChart";
import { VolumeStudy } from "@/components/VolumeStudy";
import { Vol3D } from "@/components/Vol3D";
import { TradePlan } from "@/components/TradePlan";
import { Valuation } from "@/components/Valuation";
import { Projections } from "@/components/Projections";
import { News } from "@/components/News";
import { Fundamentals } from "@/components/Fundamentals";
import { StudiesBar, type VolMode, type Section } from "@/components/StudiesBar";
import { Panel } from "@/components/Panel";
import { Chip, Stat } from "@/components/ui";
import { Waves } from "@/components/Waves";

const SECTIONS: Section[] = [
  { id: "overview", label: "OVERVIEW" },
  { id: "news", label: "NEWS" },
  { id: "fundamentals", label: "FUNDAMENTALS" },
  { id: "chart", label: "CHART" },
  { id: "volume", label: "VOLUME" },
  { id: "vol3d", label: "3D VOLATILITY" },
  { id: "plan", label: "TRADE PLAN" },
  { id: "valuation", label: "VALUATION" },
  { id: "projections", label: "PROJECTIONS" },
];

export default function Flash() {
  const [ticker, setTicker] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [d, setD] = useState<Analysis | null>(null);
  const [m, setM] = useState<MarketData | null>(null);
  const [volMode, setVolMode] = useState<VolMode>("day");

  // workspace state: which panels are minimized. Focus = expand one, park the rest.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const focusSection = (id: string) =>
    setCollapsed(Object.fromEntries(SECTIONS.map((s) => [s.id, s.id !== id])));
  const showAll = () => setCollapsed({});
  const togglePanel = (id: string) => setCollapsed((c) => ({ ...c, [id]: !c[id] }));

  // 3D matrix layout: day = 4 weeks x 7 days, month = 3 x 4 grid of months
  const volItems = useMemo(() => {
    if (!d) return { items: [], rows: 0, cols: 0 };
    if (volMode === "day") {
      const items = (d.volDaily || []).slice(0, 28);
      return { items, rows: 4, cols: 7 };
    }
    const items = (d.volMonthly || []).slice(0, 12);
    return { items, rows: 3, cols: 4 };
  }, [d, volMode]);

  const run = async () => {
    const t = ticker.trim().toUpperCase();
    if (!t || loading) return;
    setLoading(true);
    setError(null);
    setD(null);
    setM(null);
    try {
      // real market facts first — fast, and fails cheap on a bad ticker
      const mRes = await fetch(`/api/market/${encodeURIComponent(t)}`);
      const mBody = await mRes.json();
      if (!mRes.ok) throw new Error(mBody.error || "Market data fetch failed");
      const mkt = mBody as MarketData;

      // then the agent for judgment: valuation, signal, projections, news
      const aRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker: t }),
      });
      const aBody = await aRes.json();
      if (!aRes.ok) throw new Error(aBody.error || "Analysis failed. Try again.");
      const a = aBody as Analysis;

      // real data overrides anything the agent estimated
      setM(mkt);
      setD({
        ...a,
        currentPrice: mkt.currentPrice,
        priceAsOf: `${mkt.asOf} close`,
        week52High: mkt.week52High,
        week52Low: mkt.week52Low,
        allTimeHigh: Math.max(a.allTimeHigh || 0, mkt.high2y),
        history: mkt.history,
        avgVolume: mkt.avgVolume,
        latestVolume: mkt.latestVolume,
        maxVolume: mkt.maxVolume,
        volumeSeries: mkt.volumeSeries,
        volDaily: mkt.volDaily,
        volMonthly: mkt.volMonthly,
      });
      setCollapsed({}); // fresh run opens the full board
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const rec = d?.recommendation || "HOLD";
  const recColor = rec === "LONG" ? C.green : rec === "SHORT" ? C.red : C.amber;
  const dayChange = m ? ((m.currentPrice - m.prevClose) / m.prevClose) * 100 : 0;

  // signal glow: dim beam of green (LONG) or red (SHORT) over the black bg
  const glowTint =
    d && !loading && rec === "LONG"
      ? "rgba(46, 219, 138, 0.20)"
      : d && !loading && rec === "SHORT"
        ? "rgba(255, 77, 94, 0.17)"
        : null;

  const panelProps = (id: string) => ({
    collapsed: !!collapsed[id],
    onToggle: () => togglePanel(id),
    onFocus: () => focusSection(id),
  });

  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        fontFamily: MONO,
        color: C.text,
        padding: "0 0 48px",
        position: "relative",
      }}
    >
      <Waves />
      <div
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 0,
          opacity: glowTint ? 1 : 0,
          transition: "opacity 1.6s ease",
          background: glowTint
            ? `radial-gradient(130% 100% at 84% -12%, ${glowTint} 0%, transparent 60%)`
            : "none",
        }}
      />

      {/* header */}
      <div
        style={{
          borderBottom: `1px solid ${C.border}`,
          padding: "14px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
          position: "relative",
          zIndex: 1,
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: "0.2em", color: C.amber }}>
          ⚡&nbsp;FLASH<span style={{ animation: "blink 1.1s step-end infinite" }}>▌</span>
        </div>
        <div style={{ fontSize: 10, color: C.muted, letterSpacing: "0.1em" }}>
          REAL EOD DATA · REVERSE DCF · TRADE SIGNALS · NOT FINANCIAL ADVICE
        </div>
      </div>

      <div style={{ maxWidth: 1060, margin: "0 auto", padding: "24px 20px 0", position: "relative", zIndex: 1 }}>
        <Terminal
          ticker={ticker}
          onTickerChange={setTicker}
          onRun={run}
          loading={loading}
          error={error}
          idle={!d && !loading && !error}
        />

        {/* ================= workspace ================= */}
        {d && !loading && (
          <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 12 }}>
            {/* price strip — always visible above the board */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
                alignItems: "flex-end",
              }}
            >
              <div>
                <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: "0.06em" }}>
                  {d.ticker}{" "}
                  <span style={{ color: C.muted, fontSize: 13, fontWeight: 400 }}>{d.companyName}</span>
                </div>
                <div style={{ fontSize: 32, fontWeight: 700, color: C.amber, marginTop: 2 }}>
                  {fmt(d.currentPrice)}
                  {m && (
                    <span
                      style={{
                        fontSize: 14,
                        marginLeft: 10,
                        fontWeight: 600,
                        color: dayChange >= 0 ? C.green : C.red,
                      }}
                    >
                      {dayChange >= 0 ? "+" : ""}
                      {dayChange.toFixed(2)}%
                    </span>
                  )}
                  <span style={{ fontSize: 11, color: C.muted, marginLeft: 12, fontWeight: 400 }}>
                    as of {d.priceAsOf}
                  </span>
                </div>
              </div>
              <div
                style={{
                  border: `2px solid ${recColor}`,
                  color: recColor,
                  padding: "10px 20px",
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: "0.2em",
                  textAlign: "center",
                }}
              >
                {rec}
                <div style={{ fontSize: 10, letterSpacing: "0.14em", color: C.muted, marginTop: 4 }}>
                  CONVICTION: {d.conviction}
                </div>
              </div>
            </div>

            {/* section switchboard — one click to focus, ALL restores the board */}
            <StudiesBar sections={SECTIONS} collapsed={collapsed} onFocus={focusSection} onAll={showAll} />

            <Panel title={`Overview — ${d.ticker}`} {...panelProps("overview")}>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {m && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                      gap: 10,
                    }}
                  >
                    <Stat label="Prev close" value={fmt(m.prevClose)} />
                    <Stat label="Open" value={fmt(m.open)} />
                    <Stat label="Day low" value={fmt(m.dayLow)} />
                    <Stat label="Day high" value={fmt(m.dayHigh)} />
                  </div>
                )}
                <StatGrid d={d} />
                <RangeBar d={d} />
              </div>
            </Panel>

            <Panel title="News" {...panelProps("news")}>
              <News d={d} />
            </Panel>

            <Panel title="Fundamentals — key metrics" {...panelProps("fundamentals")}>
              <Fundamentals d={d} />
            </Panel>

            <Panel
              title={`Price history — ${d.history.length > 40 ? "2 years · daily closes" : "5 years"}`}
              {...panelProps("chart")}
            >
              <PriceChart d={d} />
            </Panel>

            <Panel title="Volume study (M shares)" {...panelProps("volume")}>
              <VolumeStudy d={d} />
            </Panel>

            <Panel
              title={`Volatility 3D bar matrix — ${volMode === "day" ? "last 28 trading days" : "last 12 months"}`}
              {...panelProps("vol3d")}
              extra={
                <span
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Chip on={volMode === "day"} onClick={() => setVolMode("day")}>
                    DAY
                  </Chip>
                  <Chip on={volMode === "month"} onClick={() => setVolMode("month")}>
                    MONTH
                  </Chip>
                </span>
              }
            >
              {volItems.items.length > 0 && (
                <>
                  <Vol3D items={volItems.items} rows={volItems.rows} cols={volItems.cols} />
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                      marginTop: 8,
                    }}
                  >
                    <div style={{ fontSize: 11, color: C.muted }}>
                      Bar height &amp; color = annualized realized volatility. Hover any bar for the exact
                      reading.
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: C.muted }}>
                      <span style={{ width: 10, height: 10, background: C.green, display: "inline-block" }} />{" "}
                      CALM
                      <span
                        style={{ width: 10, height: 10, background: "#FFB300", display: "inline-block", marginLeft: 8 }}
                      />{" "}
                      ELEVATED
                      <span
                        style={{ width: 10, height: 10, background: C.red, display: "inline-block", marginLeft: 8 }}
                      />{" "}
                      EXTREME
                    </div>
                  </div>
                </>
              )}
            </Panel>

            <Panel title={`Trade plan — ${rec.toLowerCase()} setup`} {...panelProps("plan")}>
              <TradePlan d={d} />
            </Panel>

            <Panel title="Valuation — reverse DCF" {...panelProps("valuation")}>
              <Valuation d={d} />
            </Panel>

            <Panel title="Price projection — 5 & 10 year scenarios" {...panelProps("projections")}>
              <Projections d={d} />
            </Panel>

            {/* disclaimer */}
            <div
              style={{
                fontSize: 10,
                color: C.muted,
                lineHeight: 1.8,
                borderTop: `1px solid ${C.border}`,
                paddingTop: 12,
              }}
            >
              :: FLASH is an AI research tool for educational purposes. Prices, volume, and volatility are
              computed from end-of-day exchange data (Polygon.io) and may lag intraday moves; news and
              fundamentals are agent-researched via web search; valuation, signals, and projections are
              model-generated scenarios, not forecasts. Nothing here is investment advice — do your own
              diligence before trading.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
