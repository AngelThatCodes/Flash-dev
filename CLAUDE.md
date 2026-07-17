# FLASH — Project Context for Claude Code

FLASH is an AI-powered stock analysis terminal. The working prototype lives in
`prototype/flash.jsx` (a single-file React artifact built in Claude.ai). The goal
is to turn it into a deployed Next.js web app with real market data.

## Owner
Howard — MS Finance (Quant concentration) student, building FLASH both as a
personal trading research tool and a portfolio project for trading-desk recruiting.

## What the prototype already does
- Terminal-style UI: black (#040807) with a dark-teal wave backdrop, teal (#19C6AC) accents, IBM Plex Mono, blinking cursor. (Re-themed Jul 2026 from the prototype's amber; `C.amber` in lib/theme.ts now holds the teal accent value.)
- Ticker input → calls Claude API with web search → returns structured JSON analysis
- Panels: price header, stat grid (52w high/low, ATH, mkt cap, P/E, revenue),
  52-week range position bar, 5-year price history chart (recharts),
  volume study (monthly bars + avg line + radial gauges),
  3D volatility bar matrix (three.js, drag/zoom, DAY/MONTH toggle),
  trade plan (LONG/SHORT/HOLD, entry/target/stop), reverse DCF valuation,
  5 & 10-year bear/base/bull projections with revenue table
- STUDIES settings bar to toggle panels on/off

## Target architecture (see docs/ARCHITECTURE.md)
- Next.js 14+ (App Router), deployed on Vercel
- Real market data: Polygon.io free tier (end-of-day OHLCV) — API key in .env, never client-side
- Claude API (server-side route) for the analysis agent — narrative, signals, DCF reasoning
- Volatility and volume computed from REAL daily closes (no more agent estimates)
- SQLite/Postgres (or Vercel KV) for watchlists and saved analyses

## Working rules
1. Preserve the terminal aesthetic — do not redesign toward a generic dashboard look.
2. Keep API keys server-side only. Client never talks to Polygon or Anthropic directly.
3. Every feature comes from docs/IDEAS.md or docs/ROADMAP.md. When you complete one,
   check its boxes ([x]) in that file in the same commit.
4. Realized volatility = stdev of daily log returns × sqrt(252), computed from real data.
5. Always show the "not financial advice" disclaimer on any page with signals.
6. Small, reviewable commits with clear messages.

## Where things live
- `docs/ROADMAP.md`   — phased build plan with checkboxes (source of truth for priorities)
- `docs/IDEAS.md`     — idea backlog with status checkboxes (Designed / Coded / Integrated)
- `docs/ARCHITECTURE.md` — target stack and data flow
- `prompts/kickoff-prompt.md` — the prompt that starts the build
- `prototype/flash.jsx` — the reference implementation to port
