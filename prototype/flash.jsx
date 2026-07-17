import React, { useState, useRef, useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  ComposedChart, AreaChart, Area, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, BarChart, Bar, Cell, Legend,
} from "recharts";

/* ============================================================
   FLASH — AI-powered stock analysis terminal
   Live data via Claude + web search. Educational use only.
   ============================================================ */

const C = {
  bg: "#0A0E12",
  panel: "#10161D",
  panelSoft: "#0D1319",
  border: "#1E2933",
  amber: "#FFB300",
  amberDim: "#8A6400",
  green: "#2EDB8A",
  red: "#FF4D5E",
  text: "#D8E0E8",
  muted: "#66788A",
  grid: "#16202B",
};

const MONO = "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

const SCHEMA_PROMPT = (ticker) => `You are a quantitative equity research agent. Research the stock ticker "${ticker}" using web search. Find the CURRENT stock price, 52-week high/low, all-time high, market cap, P/E, trailing-twelve-month revenue, and approximate historical prices.

Then produce a full analysis:
1) A reverse-DCF style read: roughly what revenue growth the current market price implies, and your estimate of intrinsic value per share.
2) A trade recommendation: LONG, SHORT, or HOLD, with entry, target, and stop levels based on technicals (52w range position, trend) and valuation.
3) 5-year and 10-year price projections (bear / base / bull scenarios) and projected revenue with % change vs today.

Respond with ONLY a valid JSON object. No markdown, no backticks, no commentary before or after. Use this exact schema (numbers as plain numbers, no $ or commas):

{
 "ticker": "${ticker.toUpperCase()}",
 "companyName": "",
 "currentPrice": 0,
 "priceAsOf": "",
 "week52High": 0,
 "week52Low": 0,
 "allTimeHigh": 0,
 "marketCap": "",
 "peRatio": null,
 "revenueTTM": "",
 "revenueGrowthPct": 0,
 "history": [{"period": "2021", "price": 0}],
 "intrinsicValue": 0,
 "impliedGrowthPct": 0,
 "valuationSummary": "",
 "recommendation": "LONG",
 "conviction": "MEDIUM",
 "entryPrice": 0,
 "targetPrice": 0,
 "stopLoss": 0,
 "rationale": "",
 "keySignals": ["", "", ""],
 "risks": ["", ""],
 "avgVolume": 0,
 "latestVolume": 0,
 "maxVolume": 0,
 "volumeSeries": [{"p": "Aug", "v": 0}],
 "volMonthly": [{"p": "Aug 25", "v": 0}],
 "volDaily": [{"p": "Jul 1", "v": 0}],
 "projections": {
   "fiveYear": {"bear": 0, "base": 0, "bull": 0, "revenueBase": "", "revenueChangePct": 0},
   "tenYear": {"bear": 0, "base": 0, "bull": 0, "revenueBase": "", "revenueChangePct": 0}
 }
}

For "history": give EXACTLY 8 points from ~5 years ago to now, each with a short period label like "2021", "2025", "Now". The last point must equal currentPrice.
Volume study (in millions of shares): "avgVolume" = average daily volume, "latestVolume" = most recent session volume, "maxVolume" = highest daily volume of the past year. "volumeSeries" = EXACTLY 12 points of average daily volume per month for the last 12 months, oldest first, p = 3-letter month.
Volatility (annualized realized volatility, %): "volMonthly" = EXACTLY 12 monthly values for the last 12 months, oldest first, p like "Aug 25". "volDaily" = EXACTLY 28 values estimating daily volatility over the last 28 trading days, oldest first, p like "Jun 17". Base estimates on real price ranges found in search; approximate where exact data is unavailable.
"valuationSummary": max 2 short sentences on what growth the market is pricing in vs. what is realistic.
"rationale": max 3 short sentences justifying the LONG/SHORT/HOLD call, referencing where price sits vs 52w range and intrinsic value.
Keep every string field brief. Output compact JSON on a single line with no line breaks.`;

/* Try to salvage a truncated JSON payload by closing open strings/brackets */
function repairJson(raw) {
  let s = raw;
  // strip a trailing dangling fragment after the last complete value
  let inStr = false, esc = false;
  const stack = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (esc) { esc = false; continue; }
    if (ch === "\\") { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === "{" || ch === "[") stack.push(ch);
    if (ch === "}" || ch === "]") stack.pop();
  }
  if (inStr) s += '"';
  s = s.replace(/,\s*$/, "");
  while (stack.length) {
    const open = stack.pop();
    s += open === "{" ? "}" : "]";
  }
  return s;
}

async function fetchAnalysisOnce(ticker) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 6000,
      messages: [{ role: "user", content: SCHEMA_PROMPT(ticker) }],
      tools: [{ type: "web_search_20250305", name: "web_search" }],
    }),
  });
  if (!response.ok) throw new Error(`API request failed (${response.status})`);
  const data = await response.json();
  const text = (data.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  const clean = text.replace(/```json|```/g, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start === -1) throw new Error("Agent returned no parseable data");
  const slice = end > start ? clean.slice(start, end + 1) : clean.slice(start);
  try {
    return JSON.parse(slice);
  } catch {
    // response may be truncated — attempt structural repair
    return JSON.parse(repairJson(clean.slice(start)));
  }
}

async function fetchAnalysis(ticker) {
  let d;
  try {
    d = await fetchAnalysisOnce(ticker);
  } catch {
    // one automatic retry — transient truncation/format issues usually clear
    d = await fetchAnalysisOnce(ticker);
  }
  // normalize: fill any gaps so the UI never crashes on a partial payload
  const scen = (s) => ({ bear: 0, base: 0, bull: 0, revenueBase: "—", revenueChangePct: 0, ...(s || {}) });
  return {
    companyName: "", currentPrice: 0, priceAsOf: "latest", week52High: 0, week52Low: 0,
    allTimeHigh: 0, marketCap: "—", peRatio: null, revenueTTM: "—", revenueGrowthPct: 0,
    history: [], intrinsicValue: 0, impliedGrowthPct: 0, valuationSummary: "",
    recommendation: "HOLD", conviction: "MEDIUM", entryPrice: 0, targetPrice: 0, stopLoss: 0,
    rationale: "", keySignals: [], risks: [],
    avgVolume: 0, latestVolume: 0, maxVolume: 0,
    volumeSeries: [], volMonthly: [], volDaily: [],
    ...d,
    ticker: (d.ticker || ticker).toUpperCase(),
    projections: {
      fiveYear: scen(d.projections?.fiveYear),
      tenYear: scen(d.projections?.tenYear),
    },
  };
}

/* ---------- small building blocks ---------- */

const fmt = (n, d = 2) =>
  n === null || n === undefined || isNaN(n)
    ? "—"
    : "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

const pct = (n) =>
  n === null || n === undefined || isNaN(n) ? "—" : `${n > 0 ? "+" : ""}${Number(n).toFixed(1)}%`;

function Stat({ label, value, tone }) {
  return (
    <div style={{
      background: C.panelSoft, border: `1px solid ${C.border}`,
      padding: "10px 14px", minWidth: 0,
    }}>
      <div style={{ fontSize: 10, letterSpacing: "0.12em", color: C.muted, textTransform: "uppercase" }}>{label}</div>
      <div style={{
        fontSize: 16, marginTop: 4, fontWeight: 600,
        color: tone === "up" ? C.green : tone === "down" ? C.red : C.text,
        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
      }}>{value}</div>
    </div>
  );
}

function PanelTitle({ children }) {
  return (
    <div style={{
      fontSize: 11, letterSpacing: "0.16em", color: C.amber,
      textTransform: "uppercase", marginBottom: 12,
      display: "flex", alignItems: "center", gap: 8,
    }}>
      <span style={{ width: 8, height: 8, background: C.amber, display: "inline-block" }} />
      {children}
    </div>
  );
}

function ChartTip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{
      background: "#050809", border: `1px solid ${C.border}`, padding: "8px 12px",
      fontFamily: MONO, fontSize: 12, color: C.text,
    }}>
      <div style={{ color: C.muted, marginBottom: 4 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color }}>
          {p.name}: {fmt(p.value)}
        </div>
      ))}
    </div>
  );
}

/* ---------- gauge (radial dial, like a terminal instrument) ---------- */

function Gauge({ label, value, max, display }) {
  const cx = 70, cy = 74, r = 54;
  const start = -210, end = 30; // 240° sweep
  const t = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const ang = start + (end - start) * t;
  const polar = (a) => {
    const rad = (a * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const arc = (a0, a1, color, w) => {
    const [x0, y0] = polar(a0);
    const [x1, y1] = polar(a1);
    const large = a1 - a0 > 180 ? 1 : 0;
    return <path d={`M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`} stroke={color} strokeWidth={w} fill="none" strokeLinecap="round" />;
  };
  return (
    <div style={{ background: C.panelSoft, border: `1px solid ${C.border}`, padding: "12px 10px 6px", textAlign: "center" }}>
      <div style={{ fontSize: 10, letterSpacing: "0.12em", color: C.muted, textTransform: "uppercase", marginBottom: 2 }}>{label}</div>
      <svg width="140" height="98" viewBox="0 0 140 98" style={{ maxWidth: "100%" }}>
        {arc(start, end, C.grid, 8)}
        {t > 0.01 && arc(start, ang, C.amber, 8)}
        <text x={cx} y={cy - 2} textAnchor="middle" fill={C.text} fontSize="17" fontWeight="700" fontFamily={MONO}>{display}</text>
        <text x={cx - r} y={94} textAnchor="middle" fill={C.muted} fontSize="9" fontFamily={MONO}>0</text>
        <text x={cx + r} y={94} textAnchor="middle" fill={C.muted} fontSize="9" fontFamily={MONO}>{max >= 1000 ? Math.round(max).toLocaleString() : Math.round(max)}</text>
      </svg>
    </div>
  );
}

/* ---------- 3D volatility bar matrix (three.js) ---------- */

function volColor(t) {
  // green -> amber -> red across normalized volatility
  const a = new THREE.Color("#2EDB8A"), b = new THREE.Color("#FFB300"), c = new THREE.Color("#FF4D5E");
  return t < 0.5 ? a.clone().lerp(b, t * 2) : b.clone().lerp(c, (t - 0.5) * 2);
}

function Vol3D({ items, rows, cols }) {
  const mountRef = useRef(null);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !items.length) return;

    const W = mount.clientWidth, H = 320;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.cursor = "grab";
    renderer.domElement.style.touchAction = "none";

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(6, 12, 8);
    scene.add(dir);

    const group = new THREE.Group();
    scene.add(group);

    const vMax = Math.max(...items.map((i) => i.v), 0.001);
    const gap = 1.05, maxH = 5;
    const offX = ((cols - 1) * gap) / 2, offZ = ((rows - 1) * gap) / 2;
    const meshes = [];

    items.forEach((it, idx) => {
      const row = Math.floor(idx / cols), col = idx % cols;
      const t = it.v / vMax;
      const h = Math.max(0.08, t * maxH);
      const geo = new THREE.BoxGeometry(0.72, h, 0.72);
      const mat = new THREE.MeshLambertMaterial({ color: volColor(t) });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(col * gap - offX, h / 2, row * gap - offZ);
      mesh.userData = { label: it.p, vol: it.v };
      group.add(mesh);
      meshes.push(mesh);
    });

    const gridSize = Math.max(cols, rows) * gap + 2;
    const grid = new THREE.GridHelper(gridSize, Math.round(gridSize), 0x1e2933, 0x16202b);
    scene.add(grid);

    // camera orbit state (custom controls — drag to rotate, wheel to zoom)
    let theta = Math.PI / 4, phi = 1.05, radius = Math.max(cols, rows) * 1.9 + 4;
    const applyCam = () => {
      camera.position.set(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(0, maxH / 3, 0);
    };
    applyCam();

    let dragging = false, px = 0, py = 0;
    const onDown = (e) => { dragging = true; px = e.clientX; py = e.clientY; renderer.domElement.style.cursor = "grabbing"; };
    const onUp = () => { dragging = false; renderer.domElement.style.cursor = "grab"; };

    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let hovered = null;

    const onMove = (e) => {
      if (dragging) {
        theta += (e.clientX - px) * 0.008;
        phi = Math.min(1.45, Math.max(0.35, phi - (e.clientY - py) * 0.006));
        px = e.clientX; py = e.clientY;
        applyCam();
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(meshes)[0]?.object || null;
      if (hit !== hovered) {
        if (hovered) hovered.material.emissive?.setHex?.(0x000000);
        hovered = hit;
        if (hovered) {
          hovered.material.emissive?.setHex?.(0x333333);
          setHover({ label: hovered.userData.label, vol: hovered.userData.vol, x: e.clientX - rect.left, y: e.clientY - rect.top });
        } else setHover(null);
      } else if (hovered) {
        setHover((s) => s && { ...s, x: e.clientX - rect.left, y: e.clientY - rect.top });
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      radius = Math.min(60, Math.max(6, radius + e.deltaY * 0.02));
      applyCam();
    };

    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", () => setHover(null));
    el.addEventListener("wheel", onWheel, { passive: false });

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    let raf;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!dragging && !reduceMotion) { theta += 0.0015; applyCam(); }
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("wheel", onWheel);
      meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
      renderer.dispose();
      mount.removeChild(el);
    };
  }, [items, rows, cols]);

  return (
    <div style={{ position: "relative" }}>
      <div ref={mountRef} style={{ width: "100%", height: 320 }} />
      {hover && (
        <div style={{
          position: "absolute", left: Math.min(hover.x + 14, 560), top: hover.y + 10,
          background: "#050809", border: `1px solid ${C.border}`, padding: "6px 10px",
          fontSize: 11, pointerEvents: "none", whiteSpace: "nowrap",
        }}>
          <span style={{ color: C.muted }}>{hover.label}</span>{" "}
          <span style={{ color: C.amber, fontWeight: 700 }}>{Number(hover.vol).toFixed(1)}%</span>
        </div>
      )}
      <div style={{ position: "absolute", right: 8, bottom: 6, fontSize: 9, color: C.muted, letterSpacing: "0.08em" }}>
        DRAG TO ROTATE · SCROLL TO ZOOM
      </div>
    </div>
  );
}

/* ---------- studies toggle chip ---------- */

function Chip({ on, onClick, children }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: on ? C.amber : "transparent",
        color: on ? "#0A0E12" : C.muted,
        border: `1px solid ${on ? C.amber : C.border}`,
        fontFamily: MONO, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em",
        padding: "6px 12px", cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

const BOOT_LINES = [
  "FLASH v1.0 — session open",
  "data feed ..... web search [LIVE]",
  "model ......... claude-sonnet",
  "modules ....... price / volume / 3D volatility / reverse-DCF / signals / 5-10y projection",
  "awaiting ticker input _",
];

/* ---------- main app ---------- */

export default function Flash() {
  const [ticker, setTicker] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadStep, setLoadStep] = useState(0);
  const [error, setError] = useState(null);
  const [d, setD] = useState(null);
  const [showVolume, setShowVolume] = useState(true);
  const [showVolMatrix, setShowVolMatrix] = useState(true);
  const [volMode, setVolMode] = useState("day"); // "day" | "month"
  const inputRef = useRef(null);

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

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setLoadStep((s) => (s + 1) % 4), 900);
    return () => clearInterval(t);
  }, [loading]);

  const run = async () => {
    const t = ticker.trim().toUpperCase();
    if (!t || loading) return;
    setLoading(true); setError(null); setD(null);
    try {
      const result = await fetchAnalysis(t);
      setD(result);
    } catch (e) {
      setError(e.message || "Analysis failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const rec = d?.recommendation || "HOLD";
  const recColor = rec === "LONG" ? C.green : rec === "SHORT" ? C.red : C.amber;
  const upside = d ? ((d.targetPrice - d.currentPrice) / d.currentPrice) * 100 : 0;
  const ivGap = d ? ((d.intrinsicValue - d.currentPrice) / d.currentPrice) * 100 : 0;
  const rangePos = d && d.week52High > d.week52Low
    ? ((d.currentPrice - d.week52Low) / (d.week52High - d.week52Low)) * 100
    : 50;

  const projData = d ? [
    { period: "Now", bear: d.currentPrice, base: d.currentPrice, bull: d.currentPrice },
    { period: "5Y", bear: d.projections.fiveYear.bear, base: d.projections.fiveYear.base, bull: d.projections.fiveYear.bull },
    { period: "10Y", bear: d.projections.tenYear.bear, base: d.projections.tenYear.base, bull: d.projections.tenYear.bull },
  ] : [];

  const scenarioRows = d ? [
    { h: "5-YEAR", ...d.projections.fiveYear },
    { h: "10-YEAR", ...d.projections.tenYear },
  ] : [];

  const loadMsgs = ["querying live market data", "reading filings & price history", "running reverse DCF", "building projections"];

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: MONO, color: C.text, padding: "0 0 48px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&display=swap');
        @keyframes blink { 0%,49% {opacity:1} 50%,100% {opacity:0} }
        @keyframes pulse { 0%,100% {opacity:1} 50% {opacity:.35} }
        input:focus { outline: 1px solid ${C.amber}; }
        @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
      `}</style>

      {/* header */}
      <div style={{
        borderBottom: `1px solid ${C.border}`, padding: "14px 20px",
        display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8,
      }}>
        <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: "0.2em", color: C.amber }}>
          ⚡&nbsp;FLASH<span style={{ animation: "blink 1.1s step-end infinite" }}>▌</span>
        </div>
        <div style={{ fontSize: 10, color: C.muted, letterSpacing: "0.1em" }}>
          LIVE WEB DATA · REVERSE DCF · TRADE SIGNALS · NOT FINANCIAL ADVICE
        </div>
      </div>

      <div style={{ maxWidth: 1060, margin: "0 auto", padding: "24px 20px 0" }}>

        {/* command line input */}
        <div
          onClick={() => inputRef.current?.focus()}
          style={{
            background: "#050809", border: `1px solid ${C.border}`,
            padding: "14px 16px", display: "flex", alignItems: "center", gap: 10, cursor: "text",
          }}
        >
          <span style={{ color: C.green, fontWeight: 700 }}>&gt;</span>
          <span style={{ color: C.muted, fontSize: 12 }}>analyze</span>
          <input
            ref={inputRef}
            value={ticker}
            onChange={(e) => setTicker(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && run()}
            placeholder="TICKER  (PYPL, NVDA, APLD…)"
            maxLength={6}
            style={{
              flex: 1, background: "transparent", border: "none", color: C.text,
              fontFamily: MONO, fontSize: 16, fontWeight: 600, letterSpacing: "0.15em",
            }}
          />
          <button
            onClick={run}
            disabled={loading || !ticker.trim()}
            style={{
              background: loading ? C.amberDim : C.amber, color: "#0A0E12", border: "none",
              fontFamily: MONO, fontWeight: 700, fontSize: 12, letterSpacing: "0.12em",
              padding: "9px 18px", cursor: loading ? "wait" : "pointer",
            }}
          >
            {loading ? "RUNNING…" : "RUN"}
          </button>
        </div>

        {/* boot / idle state */}
        {!d && !loading && !error && (
          <div style={{ marginTop: 28, color: C.muted, fontSize: 12, lineHeight: 2 }}>
            {BOOT_LINES.map((l, i) => (
              <div key={i}><span style={{ color: C.amberDim }}>::</span> {l}</div>
            ))}
          </div>
        )}

        {/* loading */}
        {loading && (
          <div style={{ marginTop: 28, fontSize: 13, color: C.amber, animation: "pulse 1.4s ease infinite" }}>
            :: {loadMsgs[loadStep]}…
            <div style={{ color: C.muted, fontSize: 11, marginTop: 8 }}>
              agent is searching the web and reasoning — usually 20–60 seconds
            </div>
          </div>
        )}

        {/* error */}
        {error && (
          <div style={{
            marginTop: 24, border: `1px solid ${C.red}`, background: "#1A0D10",
            padding: "12px 16px", color: C.red, fontSize: 13,
          }}>
            ERR :: {error} — check the ticker and run again.
          </div>
        )}

        {/* ================= results ================= */}
        {d && !loading && (
          <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 18 }}>

            {/* price header */}
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
              <div>
                <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.06em" }}>
                  {d.ticker} <span style={{ color: C.muted, fontSize: 14, fontWeight: 400 }}>{d.companyName}</span>
                </div>
                <div style={{ fontSize: 34, fontWeight: 700, color: C.amber, marginTop: 4 }}>
                  {fmt(d.currentPrice)}
                  <span style={{ fontSize: 11, color: C.muted, marginLeft: 12, fontWeight: 400 }}>as of {d.priceAsOf}</span>
                </div>
              </div>
              <div style={{
                border: `2px solid ${recColor}`, color: recColor, padding: "12px 22px",
                fontSize: 20, fontWeight: 700, letterSpacing: "0.2em", textAlign: "center",
              }}>
                {rec}
                <div style={{ fontSize: 10, letterSpacing: "0.14em", color: C.muted, marginTop: 4 }}>
                  CONVICTION: {d.conviction}
                </div>
              </div>
            </div>

            {/* stat grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
              <Stat label="52W High" value={fmt(d.week52High)} />
              <Stat label="52W Low" value={fmt(d.week52Low)} />
              <Stat label="All-Time High" value={fmt(d.allTimeHigh)} />
              <Stat label="Market Cap" value={d.marketCap} />
              <Stat label="P/E" value={d.peRatio ?? "—"} />
              <Stat label="Revenue TTM" value={d.revenueTTM} tone={d.revenueGrowthPct >= 0 ? "up" : "down"} />
            </div>

            {/* 52w range position bar */}
            <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
              <PanelTitle>Position in 52-week range</PanelTitle>
              <div style={{ position: "relative", height: 6, background: C.grid, margin: "18px 0 6px" }}>
                <div style={{
                  position: "absolute", left: `${Math.min(98, Math.max(0, rangePos))}%`, top: -5,
                  width: 4, height: 16, background: C.amber,
                }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.muted }}>
                <span>LOW {fmt(d.week52Low)}</span>
                <span style={{ color: C.amber }}>{rangePos.toFixed(0)}% of range</span>
                <span>HIGH {fmt(d.week52High)}</span>
              </div>
            </div>

            {/* historical chart */}
            <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
              <PanelTitle>Price history — 5 years</PanelTitle>
              <div style={{ width: "100%", height: 280 }}>
                <ResponsiveContainer>
                  <ComposedChart data={d.history} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={C.amber} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={C.amber} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis dataKey="period" tick={{ fill: C.muted, fontSize: 10, fontFamily: MONO }} tickLine={false} axisLine={{ stroke: C.border }} />
                    <YAxis tick={{ fill: C.muted, fontSize: 10, fontFamily: MONO }} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={54} />
                    <Tooltip content={<ChartTip />} />
                    <ReferenceLine y={d.week52High} stroke={C.green} strokeDasharray="4 4" label={{ value: "52W HIGH", fill: C.green, fontSize: 9, fontFamily: MONO, position: "insideTopRight" }} />
                    <ReferenceLine y={d.week52Low} stroke={C.red} strokeDasharray="4 4" label={{ value: "52W LOW", fill: C.red, fontSize: 9, fontFamily: MONO, position: "insideBottomRight" }} />
                    <ReferenceLine y={d.intrinsicValue} stroke="#5BA8FF" strokeDasharray="2 6" label={{ value: "INTRINSIC", fill: "#5BA8FF", fontSize: 9, fontFamily: MONO, position: "insideTopLeft" }} />
                    <Area type="monotone" dataKey="price" name="Price" stroke={C.amber} strokeWidth={2} fill="url(#pg)" dot={{ r: 2, fill: C.amber }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* studies settings */}
            <div style={{
              display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
              background: C.panelSoft, border: `1px solid ${C.border}`, padding: "10px 14px",
            }}>
              <span style={{ fontSize: 10, letterSpacing: "0.16em", color: C.muted }}>STUDIES ::</span>
              <Chip on={showVolume} onClick={() => setShowVolume(!showVolume)}>VOLUME</Chip>
              <Chip on={showVolMatrix} onClick={() => setShowVolMatrix(!showVolMatrix)}>3D VOLATILITY</Chip>
              {showVolMatrix && (
                <span style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: "auto" }}>
                  <span style={{ fontSize: 10, letterSpacing: "0.12em", color: C.muted }}>GRANULARITY:</span>
                  <Chip on={volMode === "day"} onClick={() => setVolMode("day")}>DAY</Chip>
                  <Chip on={volMode === "month"} onClick={() => setVolMode("month")}>MONTH</Chip>
                </span>
              )}
            </div>

            {/* volume study */}
            {showVolume && (d.volumeSeries || []).length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "minmax(280px, 2.2fr) minmax(150px, 1fr) minmax(150px, 1fr)", gap: 18 }}>
                <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px", minWidth: 0 }}>
                  <PanelTitle>Volume — avg daily by month (M shares)</PanelTitle>
                  <div style={{ width: "100%", height: 200 }}>
                    <ResponsiveContainer>
                      <BarChart data={d.volumeSeries} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                        <CartesianGrid stroke={C.grid} vertical={false} />
                        <XAxis dataKey="p" tick={{ fill: C.muted, fontSize: 9, fontFamily: MONO }} tickLine={false} axisLine={{ stroke: C.border }} />
                        <YAxis tick={{ fill: C.muted, fontSize: 9, fontFamily: MONO }} tickLine={false} axisLine={false} width={40} />
                        <Tooltip
                          cursor={{ fill: "#16202B" }}
                          content={({ active, payload, label }) => active && payload?.length ? (
                            <div style={{ background: "#050809", border: `1px solid ${C.border}`, padding: "6px 10px", fontFamily: MONO, fontSize: 11 }}>
                              <span style={{ color: C.muted }}>{label}</span>{" "}
                              <span style={{ color: C.amber, fontWeight: 700 }}>{Number(payload[0].value).toFixed(1)}M</span>
                            </div>
                          ) : null}
                        />
                        <ReferenceLine y={d.avgVolume} stroke={C.amber} strokeDasharray="4 4"
                          label={{ value: "AVG", fill: C.amber, fontSize: 9, fontFamily: MONO, position: "insideTopRight" }} />
                        <Bar dataKey="v" name="Volume">
                          {(d.volumeSeries || []).map((e, i) => (
                            <Cell key={i} fill={e.v >= d.avgVolume ? C.green : "#1D6B4C"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 8 }}>
                    Latest session:{" "}
                    <span style={{ color: d.latestVolume >= d.avgVolume ? C.green : C.red, fontWeight: 700 }}>
                      {Number(d.latestVolume).toFixed(1)}M
                    </span>{" "}
                    ({d.avgVolume > 0 ? pct(((d.latestVolume - d.avgVolume) / d.avgVolume) * 100) : "—"} vs avg) — volume above average confirms moves; below-average volume weakens the signal.
                  </div>
                </div>
                <Gauge label="All-time high" value={d.currentPrice} max={d.allTimeHigh} display={fmt(d.currentPrice, 0)} />
                <Gauge label="Average volume" value={d.avgVolume} max={d.maxVolume || d.avgVolume * 2} display={`${Number(d.avgVolume).toFixed(0)}M`} />
              </div>
            )}

            {/* 3D volatility bar matrix */}
            {showVolMatrix && volItems.items.length > 0 && (
              <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
                <PanelTitle>
                  Volatility 3D bar matrix — {volMode === "day" ? "last 28 trading days" : "last 12 months"}
                </PanelTitle>
                <Vol3D items={volItems.items} rows={volItems.rows} cols={volItems.cols} />
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                  <div style={{ fontSize: 11, color: C.muted }}>
                    Bar height & color = annualized realized volatility. Hover any bar for the exact reading.
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: C.muted }}>
                    <span style={{ width: 10, height: 10, background: C.green, display: "inline-block" }} /> CALM
                    <span style={{ width: 10, height: 10, background: C.amber, display: "inline-block", marginLeft: 8 }} /> ELEVATED
                    <span style={{ width: 10, height: 10, background: C.red, display: "inline-block", marginLeft: 8 }} /> EXTREME
                  </div>
                </div>
              </div>
            )}

            {/* trade plan + valuation, two columns */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 18 }}>

              <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
                <PanelTitle>Trade plan — {rec.toLowerCase()} setup</PanelTitle>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 14 }}>
                  <Stat label="Entry" value={fmt(d.entryPrice)} />
                  <Stat label="Target" value={fmt(d.targetPrice)} tone={upside >= 0 ? "up" : "down"} />
                  <Stat label="Stop" value={fmt(d.stopLoss)} tone="down" />
                </div>
                <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>
                  Implied move to target:{" "}
                  <span style={{ color: upside >= 0 ? C.green : C.red, fontWeight: 700 }}>{pct(upside)}</span>
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.7 }}>{d.rationale}</div>
                <div style={{ marginTop: 14 }}>
                  {(d.keySignals || []).map((s, i) => (
                    <div key={i} style={{ fontSize: 12, color: C.text, marginBottom: 6 }}>
                      <span style={{ color: C.green, marginRight: 8 }}>▸</span>{s}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
                <PanelTitle>Valuation — reverse DCF</PanelTitle>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                  <Stat label="Intrinsic value" value={fmt(d.intrinsicValue)} tone={ivGap >= 0 ? "up" : "down"} />
                  <Stat label="vs. price" value={pct(ivGap)} tone={ivGap >= 0 ? "up" : "down"} />
                  <Stat label="Market-implied growth" value={pct(d.impliedGrowthPct)} />
                  <Stat label="Actual rev growth" value={pct(d.revenueGrowthPct)} tone={d.revenueGrowthPct >= 0 ? "up" : "down"} />
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.7 }}>{d.valuationSummary}</div>
                <div style={{ marginTop: 14, borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
                  <div style={{ fontSize: 10, letterSpacing: "0.14em", color: C.red, marginBottom: 8 }}>KEY RISKS</div>
                  {(d.risks || []).map((r, i) => (
                    <div key={i} style={{ fontSize: 12, color: C.muted, marginBottom: 6 }}>
                      <span style={{ color: C.red, marginRight: 8 }}>▸</span>{r}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* projections */}
            <div style={{ background: C.panel, border: `1px solid ${C.border}`, padding: "16px 18px" }}>
              <PanelTitle>Price projection — 5 & 10 year scenarios</PanelTitle>
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer>
                  <ComposedChart data={projData} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis dataKey="period" tick={{ fill: C.muted, fontSize: 11, fontFamily: MONO }} tickLine={false} axisLine={{ stroke: C.border }} />
                    <YAxis tick={{ fill: C.muted, fontSize: 10, fontFamily: MONO }} tickLine={false} axisLine={false} width={54} />
                    <Tooltip content={<ChartTip />} />
                    <Legend wrapperStyle={{ fontSize: 11, fontFamily: MONO }} />
                    <Line type="monotone" dataKey="bull" name="Bull" stroke={C.green} strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="base" name="Base" stroke={C.amber} strokeWidth={2} strokeDasharray="6 3" dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="bear" name="Bear" stroke={C.red} strokeWidth={2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* scenario table */}
              <div style={{ marginTop: 12, overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ color: C.muted, textAlign: "left", letterSpacing: "0.1em" }}>
                      {["HORIZON", "BEAR", "BASE", "BULL", "PROJ. REVENUE", "REV Δ"].map((h) => (
                        <th key={h} style={{ padding: "8px 10px", borderBottom: `1px solid ${C.border}`, fontSize: 10, fontWeight: 500 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {scenarioRows.map((r) => (
                      <tr key={r.h}>
                        <td style={{ padding: "10px", color: C.amber, fontWeight: 700 }}>{r.h}</td>
                        <td style={{ padding: "10px", color: C.red }}>{fmt(r.bear)}</td>
                        <td style={{ padding: "10px", color: C.text }}>{fmt(r.base)}</td>
                        <td style={{ padding: "10px", color: C.green }}>{fmt(r.bull)}</td>
                        <td style={{ padding: "10px" }}>{r.revenueBase}</td>
                        <td style={{ padding: "10px", color: r.revenueChangePct >= 0 ? C.green : C.red, fontWeight: 600 }}>
                          {pct(r.revenueChangePct)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* disclaimer */}
            <div style={{ fontSize: 10, color: C.muted, lineHeight: 1.8, borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
              :: FLASH is an AI research tool for educational purposes. Prices, volume, and volatility readings are sourced or estimated from live web search and may be delayed or approximate; projections are model-generated scenarios, not forecasts. Nothing here is investment advice — do your own diligence before trading.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
