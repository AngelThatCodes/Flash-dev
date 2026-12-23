"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { C, MONO, fmt } from "@/lib/theme";
import type { Analysis, MarketData } from "@/lib/types";
import { extractAnalysis, normalizeAnalysis } from "@/lib/normalize";
import { Terminal } from "@/components/Terminal";
import { StatGrid } from "@/components/StatGrid";
import { RangeBar } from "@/components/RangeBar";
import { PriceChart } from "@/components/PriceChart";
import { CandleChart, type ChartStudies } from "@/components/CandleChart";
import { VolumeStudy } from "@/components/VolumeStudy";
import { Vol3D } from "@/components/Vol3D";
import { monthLabel } from "@/lib/compute";
import { TradePlan } from "@/components/TradePlan";
import { Predictive } from "@/components/Predictive";
import { Valuation } from "@/components/Valuation";
import { Projections } from "@/components/Projections";
import { News } from "@/components/News";
import { Fundamentals } from "@/components/Fundamentals";
import { StudiesBar, type VolMode, type Section } from "@/components/StudiesBar";
import { Panel } from "@/components/Panel";
import { Chip, Stat } from "@/components/ui";
import { Waves } from "@/components/Waves";
import { Watchlist, type WatchApiRow } from "@/components/Watchlist";
import { History, type HistoryApiRow } from "@/components/History";

function AgentPending({ what }: { what: string }) {
  return (
    <div style={{ fontSize: 12, color: C.amber, animation: "pulse 1.4s ease infinite", padding: "6px 0" }}>
      :: agent {what}…
    </div>
  );
}

const SECTIONS: Section[] = [
  { id: "overview", label: "OVERVIEW" },
  { id: "news", label: "NEWS" },
  { id: "fundamentals", label: "FUNDAMENTALS" },
  { id: "chart", label: "CHART" },
  { id: "volume", label: "VOLUME" },
  { id: "vol3d", label: "3D VOLATILITY" },
  { id: "plan", label: "TRADE PLAN" },
  { id: "predictive", label: "PREDICTIVE" },
  { id: "valuation", label: "VALUATION" },
  { id: "projections", label: "PROJECTIONS" },
  { id: "history", label: "HISTORY" },
];

export default function Flash() {
  const [ticker, setTicker] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [m, setM] = useState<MarketData | null>(null);
  const [agentPartial, setAgentPartial] = useState<Partial<Analysis> | null>(null);
  const [volMode, setVolMode] = useState<VolMode>("day");
  // opt-in chart studies — investor composes their own chart. VWAP defaults on.
  const [chartStudies, setChartStudies] = useState<ChartStudies>({
    vwap: true,
    macd: false,
    rsi: false,
  });
  const toggleStudy = (k: keyof ChartStudies) =>
    setChartStudies((s) => ({ ...s, [k]: !s[k] }));

  // Phase 3: persistence & track record
  const [watchRows, setWatchRows] = useState<WatchApiRow[]>([]);
  const [historyRows, setHistoryRows] = useState<HistoryApiRow[]>([]);
  const [savedView, setSavedView] = useState<{ id: number; createdAt: string } | null>(null);
  const [lastSavedId, setLastSavedId] = useState<number | null>(null);

  const refreshWatch = useCallback(async () => {
    try {
      const r = await fetch("/api/watchlist");
      if (r.ok) setWatchRows(await r.json());
    } catch {
      /* watchlist is non-critical — leave stale */
    }
  }, []);
  useEffect(() => {
    refreshWatch();
  }, [refreshWatch]);

  const refreshHistory = useCallback(async (t: string, current: number) => {
    try {
      const r = await fetch(`/api/history?ticker=${encodeURIComponent(t)}&current=${current}`);
      if (r.ok) setHistoryRows(await r.json());
    } catch {
      /* non-critical */
    }
  }, []);

  // re-open a saved read exactly as it was, instantly and for free
  const loadSavedById = useCallback(
    async (id: number) => {
      try {
        const r = await fetch(`/api/history/${id}`);
        if (!r.ok) return;
        const row = await r.json();
        setError(null);
        setLoading(false);
        setTicker(row.ticker);
        setM(row.payload.market);
        setAgentPartial(row.payload.analysis);
        setSavedView({ id: row.id, createdAt: row.createdAt });
        setCollapsed({});
        refreshHistory(row.ticker, row.payload.market.currentPrice);
      } catch {
        /* leave current view */
      }
    },
    [refreshHistory]
  );

  const goHome = () => {
    setM(null);
    setAgentPartial(null);
    setSavedView(null);
    setError(null);
    setHistoryRows([]);
    refreshWatch();
  };

  // merged view: real market facts override anything the agent produced.
  // agentPartial grows as the stream arrives, so this re-merges progressively.
  const d: Analysis | null = useMemo(() => {
    if (!m) return null;
    const a = normalizeAnalysis(agentPartial || {}, m.ticker);
    return {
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
    };
  }, [m, agentPartial]);

  // which agent-driven panels have streamed in yet
  const has = {
    rec: agentPartial?.recommendation !== undefined,
    plan: agentPartial?.entryPrice !== undefined,
    // numbers stream digit by digit, so the levels are only final once the next field starts
    levels: agentPartial?.rationale !== undefined,
    valuation: agentPartial?.intrinsicValue !== undefined,
    fundamentals: agentPartial?.fundamentals !== undefined,
    news: (agentPartial?.news?.length ?? 0) > 0,
    projections: agentPartial?.projections?.fiveYear !== undefined,
  };

  // workspace state: which panels are minimized. Focus = expand one, park the rest.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const focusSection = (id: string) =>
    setCollapsed(Object.fromEntries(SECTIONS.map((s) => [s.id, s.id !== id])));
  const showAll = () => setCollapsed({});
  const togglePanel = (id: string) => setCollapsed((c) => ({ ...c, [id]: !c[id] }));

  // 3D matrix layout: day = 4 weeks x 7 days, month = 3 x 4 grid of months
  const volItems = useMemo(() => {
    if (!d) return { items: [], rows: 0, cols: 0 };
    const reported = m?.earnings?.dates || [];
    if (volMode === "day") {
      const daily = (d.volDaily || []).slice(0, 28);
      const barDates = (m?.bars || []).slice(-daily.length).map((b) => b.date);
      const items = daily.map((it, i) =>
        reported.includes(barDates[i]) ? { ...it, earnings: barDates[i] } : it
      );
      return { items, rows: 4, cols: 7 };
    }
    const items = (d.volMonthly || []).slice(0, 12).map((it) => {
      const hit = reported.find((date) => monthLabel(date) === it.p);
      return hit ? { ...it, earnings: hit } : it;
    });
    return { items, rows: 3, cols: 4 };
  }, [d, m, volMode]);

  const run = async () => {
    const t = ticker.trim().toUpperCase();
    if (!t || loading) return;
    setLoading(true);
    setError(null);
    setM(null);
    setAgentPartial(null);
    setSavedView(null);
    setHistoryRows([]);
    try {
      // Phase 2: both requests fire in parallel. The server dedupes the
      // Polygon call, and the agent starts working immediately.
      const marketP = (async () => {
        const r = await fetch(`/api/market/${encodeURIComponent(t)}`);
        const b = await r.json();
        if (!r.ok) throw new Error(b.error || "Market data fetch failed");
        return b as MarketData;
      })();
      const analyzeP = fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker: t }),
      });

      // market facts land first — the board opens with charts immediately
      const mkt = await marketP;
      setM(mkt);
      setCollapsed({});
      setLoading(false);
      refreshHistory(t, mkt.currentPrice); // past reads visible while agent streams

      // then stream the agent's JSON, re-parsing as it grows
      const aRes = await analyzeP;
      if (aRes.headers.get("content-type")?.includes("application/json")) {
        const b = await aRes.json();
        throw new Error(b.error || "Analysis failed. Try again.");
      }
      if (!aRes.ok || !aRes.body) throw new Error("Analysis failed. Try again.");
      const reader = aRes.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        const partial = extractAnalysis(acc);
        if (partial) setAgentPartial(partial);
      }
      const final = extractAnalysis(acc);
      if (!final || final.recommendation === undefined) {
        throw new Error("Agent returned no parseable data — run again");
      }
      setAgentPartial(final);

      // Phase 3: every completed run joins the track record automatically
      try {
        const saveRes = await fetch("/api/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ market: mkt, analysis: final }),
        });
        if (saveRes.ok) {
          const { id } = await saveRes.json();
          setLastSavedId(id);
          refreshHistory(t, mkt.currentPrice);
          refreshWatch();
        }
      } catch {
        /* saving is best-effort — the run itself already succeeded */
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed. Try again.");
      setLoading(false);
    }
  };

  const rec = d?.recommendation || "HOLD";
  const recColor = rec === "LONG" ? C.green : rec === "SHORT" ? C.red : C.amber;
  const dayChange = m ? ((m.currentPrice - m.prevClose) / m.prevClose) * 100 : 0;

  // signal glow: dim beam of green (LONG) or red (SHORT) once the call streams in
  const glowTint =
    has.rec && rec === "LONG"
      ? "rgba(46, 219, 138, 0.20)"
      : has.rec && rec === "SHORT"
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

        {/* home: the track record lives on the idle screen */}
        {!d && !loading && (
          <div style={{ marginTop: 26, background: C.panel, border: `1px solid ${C.border}`, padding: "14px 18px" }}>
            <div
              style={{
                fontSize: 11,
                letterSpacing: "0.16em",
                color: C.amber,
                textTransform: "uppercase",
                marginBottom: 10,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span style={{ width: 8, height: 8, background: C.amber, display: "inline-block" }} />
              Watchlist — track record
            </div>
            <Watchlist
              rows={watchRows}
              onOpen={(row) => row.lastCall && loadSavedById(row.lastCall.id)}
              onRemove={async (t) => {
                await fetch(`/api/watchlist/${encodeURIComponent(t)}`, { method: "DELETE" });
                refreshWatch();
              }}
            />
          </div>
        )}

        {/* ================= workspace ================= */}
        {d && !loading && (
          <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 12 }}>
            {/* board controls: saved-read banner + watch / home */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <div style={{ fontSize: 11, color: savedView ? C.amber : C.muted, letterSpacing: "0.08em" }}>
                {savedView
                  ? `:: SAVED READ · ${savedView.createdAt.slice(0, 16).replace("T", " ")} — prices as of then · RUN to refresh`
                  : ":: LIVE READ — saved to history"}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Chip
                  on={watchRows.some((w) => w.ticker === d.ticker)}
                  onClick={async () => {
                    const watching = watchRows.some((w) => w.ticker === d.ticker);
                    await fetch(
                      watching ? `/api/watchlist/${encodeURIComponent(d.ticker)}` : "/api/watchlist",
                      watching
                        ? { method: "DELETE" }
                        : {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ ticker: d.ticker }),
                          }
                    );
                    refreshWatch();
                  }}
                >
                  {watchRows.some((w) => w.ticker === d.ticker) ? "WATCHING ✓" : "+ WATCH"}
                </Chip>
                <Chip on={false} onClick={goHome}>
                  ⌂ WATCHLIST
                </Chip>
              </div>
            </div>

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
                  border: `2px solid ${has.rec ? recColor : C.border}`,
                  color: has.rec ? recColor : C.muted,
                  padding: "10px 20px",
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: "0.2em",
                  textAlign: "center",
                  animation: has.rec ? "none" : "pulse 1.4s ease infinite",
                }}
              >
                {has.rec ? rec : "ANALYZING"}
                <div style={{ fontSize: 10, letterSpacing: "0.14em", color: C.muted, marginTop: 4 }}>
                  {has.rec ? `CONVICTION: ${d.conviction}` : "AGENT RUNNING…"}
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
                    <Stat label="Next earnings" value={m.earnings?.next ?? "—"} />
                  </div>
                )}
                <StatGrid d={d} />
                <RangeBar d={d} />
              </div>
            </Panel>

            <Panel title="News" {...panelProps("news")}>
              {has.news ? <News d={d} /> : <AgentPending what="scanning headlines" />}
            </Panel>

            <Panel title="Fundamentals — key metrics" {...panelProps("fundamentals")}>
              {has.fundamentals ? <Fundamentals d={d} /> : <AgentPending what="pulling key metrics" />}
            </Panel>

            <Panel
              title={
                m?.bars?.length
                  ? "Price chart — 2 years · daily candles"
                  : `Price history — ${d.history.length > 40 ? "2 years · daily closes" : "5 years"}`
              }
              {...panelProps("chart")}
              extra={
                m?.bars?.length ? (
                  <span
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span style={{ fontSize: 10, letterSpacing: "0.12em", color: C.muted }}>
                      STUDIES:
                    </span>
                    <Chip on={chartStudies.vwap} onClick={() => toggleStudy("vwap")}>
                      VWAP
                    </Chip>
                    <Chip on={chartStudies.macd} onClick={() => toggleStudy("macd")}>
                      MACD
                    </Chip>
                    <Chip on={chartStudies.rsi} onClick={() => toggleStudy("rsi")}>
                      RSI
                    </Chip>
                  </span>
                ) : undefined
              }
            >
              {m?.bars?.length ? (
                <>
                  <CandleChart
                    bars={m.bars}
                    studies={chartStudies}
                    intrinsic={d.intrinsicValue}
                    week52High={d.week52High}
                    week52Low={d.week52Low}
                    earnings={m.earnings}
                  />
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 8 }}>
                    :: VWAP = rolling 20-session volume-weighted average price · MACD (12,26,9) ·
                    RSI (14, Wilder) — toggle studies above; candles up/down = session close vs open
                    {m.earnings?.next ? ` · E = earnings (next: ${m.earnings.next}, scheduled)` : ""}
                  </div>
                </>
              ) : (
                <PriceChart d={d} />
              )}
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

            <Panel
              title={`Trade plan${has.rec ? ` — ${rec.toLowerCase()} setup` : ""}`}
              {...panelProps("plan")}
            >
              {has.plan ? (
                <TradePlan d={d} nextEarnings={m?.earnings?.next} />
              ) : (
                <AgentPending what="sizing entry / target / stop" />
              )}
            </Panel>

            <Panel title="Predictive analysis — range, odds, signals" {...panelProps("predictive")}>
              {m?.bars?.length ? (
                <Predictive
                  bars={m.bars}
                  levels={
                    has.levels ? { target: d.targetPrice, stop: d.stopLoss } : null
                  }
                  nextEarnings={m.earnings?.next}
                />
              ) : (
                <div style={{ fontSize: 12, color: C.muted }}>
                  :: this older saved read has no daily bars — RUN again for predictive analysis
                </div>
              )}
            </Panel>

            <Panel title="Valuation — reverse DCF" {...panelProps("valuation")}>
              {has.valuation ? <Valuation d={d} /> : <AgentPending what="running reverse DCF" />}
            </Panel>

            <Panel title="Price projection — 5 & 10 year scenarios" {...panelProps("projections")}>
              {has.projections ? <Projections d={d} /> : <AgentPending what="building scenarios" />}
            </Panel>

            <Panel title={`History — past reads on ${d.ticker}`} {...panelProps("history")}>
              <History
                rows={historyRows}
                activeId={savedView?.id ?? lastSavedId}
                onOpen={loadSavedById}
              />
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
              fundamentals are agent-researched via web search; predictive ranges and odds are statistical
              estimates from past prices; valuation, signals, and projections are
              model-generated scenarios, not forecasts. Nothing here is investment advice — do your own
              diligence before trading.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
