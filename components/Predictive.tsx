"use client";

import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { C, MONO, fmt, pct } from "@/lib/theme";
import type { DailyBar } from "@/lib/types";
import {
  HORIZONS,
  buildForecast,
  calibrate,
  signalTest,
  tradeOdds,
  type SignalRow,
} from "@/lib/forecast";
import { Chip, Stat } from "./ui";

const LOOKBACK = 60;
const share = (p: number) => `${Math.round(p * 100)}%`;
const dayLabel = (d: number) => (d === 0 ? "TODAY" : `${d > 0 ? "+" : ""}${d}d`);

type Row = { day: number; close?: number; mid?: number; b80?: [number, number]; b50?: [number, number] };

function ConeTip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  const r = active ? payload?.[0]?.payload : undefined;
  if (!r) return null;
  const line = (label: string, value: string, color: string = C.text) => (
    <div>
      <span style={{ color: C.muted }}>{label}</span> <span style={{ color }}>{value}</span>
    </div>
  );
  return (
    <div
      style={{
        background: "#050809",
        border: `1px solid ${C.border}`,
        padding: "8px 12px",
        fontFamily: MONO,
        fontSize: 11,
        lineHeight: 1.7,
      }}
    >
      <div style={{ color: C.muted }}>{dayLabel(r.day)} (trading days)</div>
      {r.close !== undefined && line("Close", fmt(r.close), C.amber)}
      {r.day > 0 && r.b80 && line("80% range", `${fmt(r.b80[0])} – ${fmt(r.b80[1])}`)}
      {r.day > 0 && r.b50 && line("50% range", `${fmt(r.b50[0])} – ${fmt(r.b50[1])}`)}
    </div>
  );
}

function SubHead({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 10,
        letterSpacing: "0.14em",
        color: C.amber,
        margin: "18px 0 10px",
        borderTop: `1px solid ${C.border}`,
        paddingTop: 14,
      }}
    >
      {children}
    </div>
  );
}

const verdictColor = (v: SignalRow["verdict"]) =>
  v === "LEANS UP" ? C.green : v === "LEANS DOWN" ? C.red : C.muted;

const note: React.CSSProperties = { fontSize: 11, color: C.muted, lineHeight: 1.7, marginTop: 8 };
const cell: React.CSSProperties = { padding: "9px 10px" };

/* Bare content — rendered inside a workspace Panel */
export function Predictive({
  bars,
  levels,
  nextEarnings,
}: {
  bars: DailyBar[];
  levels: { target: number; stop: number } | null; // null until the trade plan has streamed in
  nextEarnings?: string | null;
}) {
  const [horizon, setHorizon] = useState<(typeof HORIZONS)[number]>(HORIZONS[1]);
  const days = horizon.days;

  const forecast = useMemo(() => buildForecast(bars), [bars]);
  const calibration = useMemo(() => calibrate(bars), [bars]);
  const signals = useMemo(() => signalTest(bars, days), [bars, days]);
  const target = levels?.target;
  const stop = levels?.stop;
  const odds = useMemo(
    () => (forecast && target && stop ? tradeOdds(forecast, days, target, stop) : null),
    [forecast, days, target, stop]
  );

  if (!forecast)
    return (
      <div style={{ fontSize: 12, color: C.muted }}>
        :: not enough price history for a forecast — needs about four months of daily closes
      </div>
    );

  const end = forecast.cone[days];
  const cal = calibration.find((c) => c.days === days);
  const rows: Row[] = [
    ...bars.slice(-LOOKBACK, -1).map((b, i, xs) => ({ day: i - xs.length, close: b.close })),
    ...forecast.cone.slice(0, days + 1).map((p) => ({
      day: p.day,
      close: p.day === 0 ? p.p50 : undefined,
      mid: p.p50,
      b80: [p.p10, p.p90] as [number, number],
      b50: [p.p25, p.p75] as [number, number],
    })),
  ];

  // trading days to calendar days, measured from the last close
  const horizonEnd = new Date(bars[bars.length - 1].date + "T00:00:00Z");
  horizonEnd.setUTCDate(horizonEnd.getUTCDate() + Math.ceil((days * 7) / 5));
  const earningsInside = !!nextEarnings && nextEarnings <= horizonEnd.toISOString().slice(0, 10);
  const move = (p: number) => pct((p / forecast.price - 1) * 100);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <span style={{ fontSize: 10, letterSpacing: "0.12em", color: C.muted }}>HORIZON:</span>
        {HORIZONS.map((h) => (
          <Chip key={h.id} on={h.id === horizon.id} onClick={() => setHorizon(h)}>
            {h.id}
          </Chip>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <Stat label="80% range low" value={`${fmt(end.p10)} (${move(end.p10)})`} />
        <Stat label="80% range high" value={`${fmt(end.p90)} (${move(end.p90)})`} />
        <Stat label="Forecast volatility" value={`${forecast.annualVol(days).toFixed(0)}% / yr`} />
        <Stat label="80% range held before" value={cal && cal.checks > 0 ? share(cal.held) : "—"} />
      </div>

      {earningsInside && (
        <div
          style={{
            border: `1px solid ${C.amber}`,
            background: "rgba(25, 198, 172, 0.06)",
            color: C.amber,
            fontSize: 12,
            padding: "8px 12px",
            marginTop: 12,
          }}
        >
          ⚠ Earnings scheduled {nextEarnings}, inside this window. The model does not know about the
          event, so treat the range as too narrow.
        </div>
      )}

      <div style={{ width: "100%", height: 280, marginTop: 14 }}>
        <ResponsiveContainer>
          <ComposedChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis
              dataKey="day"
              type="number"
              domain={["dataMin", "dataMax"]}
              ticks={[-40, -20, 0, ...(days === 63 ? [21, 42, 63] : [days])]}
              tickFormatter={dayLabel}
              tick={{ fill: C.muted, fontSize: 10, fontFamily: MONO }}
              tickLine={false}
              axisLine={{ stroke: C.border }}
            />
            <YAxis
              tick={{ fill: C.muted, fontSize: 10, fontFamily: MONO }}
              tickFormatter={(v: number) => v.toFixed(0)}
              tickLine={false}
              axisLine={false}
              domain={["auto", "auto"]}
              width={54}
            />
            <Tooltip content={<ConeTip />} />
            <ReferenceLine x={0} stroke={C.border} />
            {odds && target && (
              <ReferenceLine
                y={target}
                stroke={C.green}
                strokeDasharray="4 4"
                ifOverflow="extendDomain"
                label={{ value: "TARGET", fill: C.green, fontSize: 9, fontFamily: MONO, position: "insideTopLeft" }}
              />
            )}
            {odds && stop && (
              <ReferenceLine
                y={stop}
                stroke={C.red}
                strokeDasharray="4 4"
                ifOverflow="extendDomain"
                label={{ value: "STOP", fill: C.red, fontSize: 9, fontFamily: MONO, position: "insideBottomLeft" }}
              />
            )}
            <Area dataKey="b80" stroke="none" fill={C.amber} fillOpacity={0.14} isAnimationActive={false} />
            <Area dataKey="b50" stroke="none" fill={C.amber} fillOpacity={0.22} isAnimationActive={false} />
            <Line dataKey="mid" stroke={C.muted} strokeDasharray="3 4" dot={false} isAnimationActive={false} />
            <Line dataKey="close" stroke={C.amber} strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div style={note}>
        Light band = 8 in 10 simulated outcomes, dark band = 5 in 10. The centre line is flat on
        purpose: the model predicts how far the price could move, not which way.
      </div>

      <SubHead>TRADE PLAN ODDS — WITHIN {horizon.id}</SubHead>
      {!levels ? (
        <div style={{ fontSize: 12, color: C.amber, animation: "pulse 1.4s ease infinite" }}>
          :: waiting for the trade plan&apos;s target and stop…
        </div>
      ) : !odds ? (
        <div style={{ fontSize: 12, color: C.muted }}>
          :: no odds — the plan&apos;s target and stop need to sit on opposite sides of today&apos;s price
        </div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
            <Stat label={`Hits target ${fmt(target)}`} value={share(odds.target)} tone="up" />
            <Stat label={`Hits stop ${fmt(stop)}`} value={share(odds.stop)} tone="down" />
            <Stat label="Hits neither" value={share(odds.neither)} />
            <Stat label="Reward : risk" value={`${odds.rewardRisk.toFixed(1)} : 1`} />
            <Stat label="Break-even win rate" value={share(odds.breakeven)} />
          </div>
          <div style={note}>
            Which level is reached first, starting from today&apos;s close and before costs. These odds
            assume no view on direction, so they show what the trade offers if the thesis adds
            nothing. Of trades that reach either level, more than {share(odds.breakeven)} need to win
            to make money.
          </div>
        </>
      )}

      <SubHead>SIGNAL TEST — WHAT HAPPENED {horizon.id} AFTER DAYS LIKE TODAY</SubHead>
      {signals.length === 0 ? (
        <div style={{ fontSize: 12, color: C.muted }}>:: not enough history to test signals</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ color: C.muted, textAlign: "left", letterSpacing: "0.1em" }}>
                {["SIGNAL", "TODAY", "PAST DAYS", "ROSE AFTER", "ANY DAY", "AVG MOVE", "VERDICT"].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "8px 10px",
                      borderBottom: `1px solid ${C.border}`,
                      fontSize: 10,
                      fontWeight: 500,
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {signals.map((s) => (
                <tr key={s.name}>
                  <td style={{ ...cell, color: C.muted }}>{s.name}</td>
                  <td style={{ ...cell, fontWeight: 600 }}>{s.state}</td>
                  <td style={cell}>{s.samples}</td>
                  <td style={cell}>{s.samples ? share(s.upRate) : "—"}</td>
                  <td style={{ ...cell, color: C.muted }}>{share(s.baseRate)}</td>
                  <td style={cell}>{s.samples ? pct(s.avgReturn) : "—"}</td>
                  <td style={{ ...cell, fontWeight: 700, color: verdictColor(s.verdict) }}>{s.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={note}>
        A signal only &quot;leans&quot; when the gap from any-day results is too large to put down to
        chance. NO EDGE is the usual answer and a useful one. TOO FEW means two years of data cannot
        settle it.
      </div>

      <SubHead>HOW MUCH TO TRUST THIS</SubHead>
      <div style={{ ...note, marginTop: 0 }}>
        {cal && cal.checks > 0 ? (
          <>
            Replayed over this stock&apos;s own past using only data available at the time, the{" "}
            {horizon.id} 80% range held{" "}
            <span style={{ color: C.text, fontWeight: 700 }}>{share(cal.held)}</span> of the time across{" "}
            {cal.checks} checks.{" "}
            {cal.independent < cal.checks &&
              `Those checks overlap, so it is closer to ${cal.independent} independent tests${
                cal.independent < 10 ? " — too few to lean on" : ""
              }. `}
            A well-calibrated model lands near 80%.{" "}
          </>
        ) : (
          "There is not enough history to replay this horizon. "
        )}
        Method: 4,000 simulated paths that resample this stock&apos;s own daily moves, scaled to
        current volatility. It cannot foresee news, earnings or a change in regime. Not financial
        advice.
      </div>
    </div>
  );
}
