"use client";

import { useEffect, useRef, useState } from "react";
import { C, MONO } from "@/lib/theme";

const BOOT_LINES = [
  "FLASH v1.1 — session open",
  "data feed ..... polygon.io EOD [LIVE]",
  "model ......... claude-sonnet + web search",
  "modules ....... price / volume / 3D volatility / reverse-DCF / signals / 5-10y projection",
  "awaiting ticker input _",
];

const LOAD_MSGS = [
  "querying live market data",
  "reading filings & price history",
  "running reverse DCF",
  "building projections",
];

export function Terminal({
  ticker,
  onTickerChange,
  onRun,
  loading,
  error,
  idle,
}: {
  ticker: string;
  onTickerChange: (t: string) => void;
  onRun: () => void;
  loading: boolean;
  error: string | null;
  idle: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loadStep, setLoadStep] = useState(0);

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setLoadStep((s) => (s + 1) % 4), 900);
    return () => clearInterval(t);
  }, [loading]);

  return (
    <>
      {/* command line input */}
      <div
        onClick={() => inputRef.current?.focus()}
        style={{
          background: "#050809",
          border: `1px solid ${C.border}`,
          padding: "14px 16px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          cursor: "text",
        }}
      >
        <span style={{ color: C.green, fontWeight: 700 }}>&gt;</span>
        <span style={{ color: C.muted, fontSize: 12 }}>analyze</span>
        <input
          ref={inputRef}
          value={ticker}
          onChange={(e) => onTickerChange(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && onRun()}
          placeholder="TICKER  (PYPL, NVDA, APLD…)"
          maxLength={6}
          style={{
            flex: 1,
            minWidth: 0,
            background: "transparent",
            border: "none",
            color: C.text,
            fontFamily: MONO,
            fontSize: 16,
            fontWeight: 600,
            letterSpacing: "0.15em",
          }}
        />
        <button
          onClick={onRun}
          disabled={loading || !ticker.trim()}
          style={{
            background: loading ? C.amberDim : C.amber,
            color: "#0A0E12",
            border: "none",
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 12,
            letterSpacing: "0.12em",
            padding: "9px 18px",
            cursor: loading ? "wait" : "pointer",
          }}
        >
          {loading ? "RUNNING…" : "RUN"}
        </button>
      </div>

      {/* boot / idle state */}
      {idle && (
        <div style={{ marginTop: 28, color: C.muted, fontSize: 12, lineHeight: 2 }}>
          {BOOT_LINES.map((l, i) => (
            <div key={i}>
              <span style={{ color: C.amberDim }}>::</span> {l}
            </div>
          ))}
        </div>
      )}

      {/* loading */}
      {loading && (
        <div
          style={{
            marginTop: 28,
            fontSize: 13,
            color: C.amber,
            animation: "pulse 1.4s ease infinite",
          }}
        >
          :: {LOAD_MSGS[loadStep]}…
          <div style={{ color: C.muted, fontSize: 11, marginTop: 8 }}>
            agent is searching the web and reasoning — usually 20–60 seconds
          </div>
        </div>
      )}

      {/* error */}
      {error && (
        <div
          style={{
            marginTop: 24,
            border: `1px solid ${C.red}`,
            background: "#1A0D10",
            padding: "12px 16px",
            color: C.red,
            fontSize: 13,
          }}
        >
          ERR :: {error} — check the ticker and run again.
        </div>
      )}
    </>
  );
}
