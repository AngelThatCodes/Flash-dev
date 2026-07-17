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
import { StudiesBar, type VolMode } from "@/components/StudiesBar";
import { PanelTitle } from "@/components/ui";
import { Waves } from "@/components/Waves";

export default function Flash() {
  const [ticker, setTicker] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [d, setD] = useState<Analysis | null>(null);
  const [showVolume, setShowVolume] = useState(true);
  const [showVolMatrix, setShowVolMatrix] = useState(true);
  const [volMode, setVolMode] = useState<VolMode>("day");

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
    try {
      // real market facts first — fast, and fails cheap on a bad ticker
      const mRes = await fetch(`/api/market/${encodeURIComponent(t)}`);
      const mBody = await mRes.json();
      if (!mRes.ok) throw new Error(mBody.error || "Market data fetch failed");
      const m = mBody as MarketData;

      // then the agent for judgment: valuation, signal, projections
      const aRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker: t }),
      });
      const aBody = await aRes.json();
      if (!aRes.ok) throw new Error(aBody.error || "Analysis failed. Try again.");
      const a = aBody as Analysis;

      // real data overrides anything the agent estimated
      setD({
        ...a,
        currentPrice: m.currentPrice,
        priceAsOf: `${m.asOf} close`,
        week52High: m.week52High,
        week52Low: m.week52Low,
        allTimeHigh: Math.max(a.allTimeHigh || 0, m.high2y),
        history: m.history,
        avgVolume: m.avgVolume,
        latestVolume: m.latestVolume,
        maxVolume: m.maxVolume,
        volumeSeries: m.volumeSeries,
        volDaily: m.volDaily,
        volMonthly: m.volMonthly,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const rec = d?.recommendation || "HOLD";
  const recColor = rec === "LONG" ? C.green : rec === "SHORT" ? C.red : C.amber;

  // signal glow: dim beam of green (LONG) or red (SHORT) over the black bg
  const glowTint =
    d && !loading && rec === "LONG"
      ? "rgba(46, 219, 138, 0.20)"
      : d && !loading && rec === "SHORT"
        ? "rgba(255, 77, 94, 0.17)"
        : null;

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

        {/* ================= results ================= */}
        {d && !loading && (
          <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 18 }}>
            {/* price header */}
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
                <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.06em" }}>
                  {d.ticker}{" "}
                  <span style={{ color: C.muted, fontSize: 14, fontWeight: 400 }}>{d.companyName}</span>
                </div>
                <div style={{ fontSize: 34, fontWeight: 700, color: C.amber, marginTop: 4 }}>
                  {fmt(d.currentPrice)}
                  <span style={{ fontSize: 11, color: C.muted, marginLeft: 12, fontWeight: 400 }}>
                    as of {d.priceAsOf}
                  </span>
                </div>
              </div>
              <div
                style={{
                  border: `2px solid ${recColor}`,
                  color: recColor,
                  padding: "12px 22px",
                  fontSize: 20,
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

            <StatGrid d={d} />
            <RangeBar d={d} />
            <PriceChart d={d} />

            <StudiesBar
              showVolume={showVolume}
              onToggleVolume={() => setShowVolume(!showVolume)}
              showVolMatrix={showVolMatrix}
              onToggleVolMatrix={() => setShowVolMatrix(!showVolMatrix)}
              volMode={volMode}
              onVolModeChange={setVolMode}
            />

            {showVolume && <VolumeStudy d={d} />}

            {/* 3D volatility bar matrix */}
            {showVolMatrix && volItems.items.length > 0 && (
              <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
                <PanelTitle>
                  Volatility 3D bar matrix — {volMode === "day" ? "last 28 trading days" : "last 12 months"}
                </PanelTitle>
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
                    <span style={{ width: 10, height: 10, background: C.green, display: "inline-block" }} /> CALM
                    <span
                      style={{ width: 10, height: 10, background: C.amber, display: "inline-block", marginLeft: 8 }}
                    />{" "}
                    ELEVATED
                    <span
                      style={{ width: 10, height: 10, background: C.red, display: "inline-block", marginLeft: 8 }}
                    />{" "}
                    EXTREME
                  </div>
                </div>
              </div>
            )}

            {/* trade plan + valuation, two columns */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: 18,
              }}
            >
              <TradePlan d={d} />
              <Valuation d={d} />
            </div>

            <Projections d={d} />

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
              computed from end-of-day exchange data (Polygon.io) and may lag intraday moves; valuation,
              signals, and projections are model-generated scenarios, not forecasts. Nothing here is
              investment advice — do your own diligence before trading.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
