# FLASH — Build Roadmap

Phases are sequential; items within a phase can be done in any order.
Check items off as they ship. Claude Code: update this file in the same
commit as the feature it describes.

## Phase 0 — Project setup
- [x] Scaffold Next.js 14 (App Router, TypeScript, no Tailwind — inline styles/CSS modules to preserve the terminal look)
- [x] Port `prototype/flash.jsx` into components: `Terminal`, `StatGrid`, `RangeBar`, `PriceChart`, `VolumeStudy`, `Gauge`, `Vol3D`, `TradePlan`, `Valuation`, `Projections`, `StudiesBar`
- [x] Git repo initialized, first commit = working port with agent-estimated data (same as prototype)
- [x] `.env.local` with `ANTHROPIC_API_KEY`, `POLYGON_API_KEY` (never committed)

## Phase 1 — Real data
- [x] `/api/market/[ticker]` route: Polygon daily OHLCV (2 years), cached to respect 5 calls/min
- [x] Volume study reads real volume (monthly averages, latest session, 52w max)
- [x] Realized volatility computed from real closes (daily + monthly, annualized)
- [x] 3D matrix consumes real vol values
- [x] Price history chart uses real closes (upgrade from 8 points to full daily series)

## Phase 2 — Smarter agent
- [x] `/api/analyze` route: send REAL computed stats to Claude → agent focuses on
      interpretation (DCF, signals, projections) instead of data gathering
- [x] Faster runs: data fetch and agent call in parallel
- [x] Streaming response so panels populate progressively

## Phase 3 — Persistence & track record
- [x] Watchlist storage (SQLite via better-sqlite3 — lib/db.ts is the storage contract; swap backend for Vercel in Phase 5)
- [x] Saved analysis history with timestamps
- [x] P&L-since-call column (grades the agent's past recommendations)

## Phase 4 — Pro charting
- [x] Candlestick chart (lightweight-charts) with volume histogram
- [x] MACD (12,26,9) + RSI panels — shipped as opt-in chart studies (owner direction), plus VWAP (rolling 20-session, defaults on)
- [ ] Earnings-date flags on charts and in trade plan

## Phase 5 — Ship it
- [x] Deploy to Vercel (live: https://flash-flash-dev.vercel.app)
- [ ] Custom domain
- [x] README with screenshots for the GitHub repo (recruiter-facing)
- [x] Disclaimer page / footer on all routes
