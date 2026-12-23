# FLASH — Idea Backlog

How to use this file: every idea gets three checkboxes.
- **Designed** — the idea is thought through (what it does, where it lives in the UI)
- **Coded** — it works in a branch or locally
- **Integrated** — merged, deployed, and live on the platform

When all three are checked, move the idea to the ✅ SHIPPED section at the bottom.
New ideas go under 💡 INBOX first, then get promoted into the backlog once designed.

---

## 💡 INBOX (raw ideas — capture first, organize later)

- Compare mode: two tickers side by side
- Sector heat view: run the agent across a whole sector
- Alerts when price crosses entry/target/stop levels
- Export analysis to PDF (one-pager for a stock pitch)
- Dark/light print stylesheet for sharing screenshots

---

## 🔨 BACKLOG

### 1. Real market data feed (Polygon.io)
- [x] Designed
- [x] Coded
- [x] Integrated (live at flash-flash-dev.vercel.app)
Notes: End-of-day OHLCV via Polygon free tier (5 calls/min). Server route `/api/market/[ticker]`.
Replaces agent-estimated prices, volume, and volatility with real data.

### 2. True realized volatility engine
- [x] Designed
- [x] Coded
- [x] Integrated (live at flash-flash-dev.vercel.app)
Notes: stdev of daily log returns × sqrt(252), rolling windows. Feeds the 3D matrix
with exchange-accurate values for both DAY and MONTH granularity.

### 3. Candlestick chart + MACD/RSI overlays
- [x] Designed
- [x] Coded
- [x] Integrated (live at flash-flash-dev.vercel.app)
Notes: Match the Dashtera reference — candles with volume underneath, MACD (12,26,9)
and RSI panels. Consider lightweight-charts (TradingView OSS) over recharts for this.
Shipped with lightweight-charts v5 panes. Per owner: indicators are OPT-IN study
chips on the chart panel (VWAP / MACD / RSI); VWAP (rolling 20-session) defaults on.
Old saved reads without OHLCV bars fall back to the Phase-1 line chart.

### 4. Watchlist with persistence
- [x] Designed
- [x] Coded
- [x] Integrated (live — Neon Postgres attached, local track record seeded)
Notes: Save analyzed tickers + the agent's call at the time. Table view: ticker,
call, entry, current price, P&L since call. This becomes a track record.

### 5. Saved analysis history
- [x] Designed
- [x] Coded
- [x] Integrated (live — Neon Postgres attached, local track record seeded)
Notes: Every RUN stores the full JSON payload with a timestamp. Lets you re-open
past reads and grade the agent's accuracy over time.

### 6. Deploy to Vercel with custom domain
- [x] Designed
- [x] Coded
- [ ] Integrated (live at flash-flash-dev.vercel.app with Neon DB; custom domain pending)
Notes: Public URL for the portfolio / resume. Env vars set via CLI; deployment
protection relaxed to previews-only so production is public.

### 7. Earnings calendar awareness
- [x] Designed
- [x] Coded
- [x] Integrated (live at flash-flash-dev.vercel.app)
Notes: Finnhub calendar feed. "E" flags on the candle chart (reported dates plus
the next scheduled one), a trade-plan warning inside 21 days, the date on the 3D
matrix hover, and the date in the agent's facts block. The free tier only reaches
back about a month, so past flags accumulate from the first run on a ticker.

### 8. Multi-timeframe range bars
- [ ] Designed
- [ ] Coded
- [ ] Integrated
Notes: Extend the 52-week position bar to 1M / 6M / 52W / 5Y toggles.

### 12. Predictive analysis section
- [x] Designed
- [x] Coded
- [x] Integrated (live at flash-flash-dev.vercel.app)
Notes: PREDICTIVE tab, computed from real daily bars in lib/forecast.ts. 1W/1M/3M
range cone (EWMA-filtered historical simulation, zero drift), odds of the trade
plan's target vs stop, a signal test against the any-day baseline, and a
walk-forward check of how often the 80% range held. The agent also receives the
ranges as facts. It forecasts range, not direction, and says so on screen.

### 11. Focus workspace (alphaspace-style)
- [x] Designed
- [x] Coded
- [x] Integrated (live at flash-flash-dev.vercel.app)
Notes: Every research section is a collapsible module with a clickable title
bar. Sticky VIEWS switchboard: one click focuses a section (expands it,
minimizes the rest to slim bars); ALL restores the board; clicking a minimized
bar swaps focus instantly. Panels stay mounted while minimized — no refetch,
"flash speed". Adds three panels toward the alphaspace reference: OVERVIEW
(prev close / open / day range, computed from real bars), NEWS (4 agent-searched
headlines with POS/NEG/NEU tone), FUNDAMENTALS (EV, EV/EBITDA, fwd/trailing P/E,
PEG, P/B, P/S, beta, EPS, dividend yield — agent-researched until a real
fundamentals feed lands in Phase 2).

### 10. Black + teal wave theme
- [x] Designed
- [x] Coded
- [x] Integrated (live at flash-flash-dev.vercel.app)
Notes: Page-wide restyle to match the owner's reference: near-black base with
layered dark-teal wave bands (fixed SVG backdrop), teal accent replacing amber
across all chrome. Green/red signal colors and the 3D vol colormap unchanged.

### 9. Signal glow background
- [x] Designed
- [x] Coded
- [x] Integrated (live at flash-flash-dev.vercel.app)
Notes: After a RUN, the page background picks up a dim radial beam from the
top-right — green for LONG, red for SHORT, nothing for HOLD. Panels keep their
opaque terminal backgrounds; the glow lives only on the black page behind them,
fading in over ~1.6s.

---

## ✅ SHIPPED (prototype phase, in Claude.ai artifact)

### Terminal UI + command-line ticker input
- [x] Designed
- [x] Coded
- [x] Integrated

### AI agent analysis (price, stats, reverse DCF, LONG/SHORT/HOLD, 5/10-yr projections)
- [x] Designed
- [x] Coded
- [x] Integrated

### Volume study (monthly bars, avg line, ATH + avg volume gauges)
- [x] Designed
- [x] Coded
- [x] Integrated

### 3D volatility bar matrix (drag/zoom, DAY/MONTH toggle, hover readings)
- [x] Designed
- [x] Coded
- [x] Integrated

### STUDIES settings bar (toggle panels on/off)
- [x] Designed
- [x] Coded
- [x] Integrated
