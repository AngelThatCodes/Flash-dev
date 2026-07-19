# ⚡ FLASH — AI stock research terminal

Type a ticker. One second later the board is live: real end-of-day market data, computed
realized volatility, a candlestick chart with opt-in studies — and an AI research agent
streaming in its reverse-DCF valuation, trade signal, and 5/10-year scenarios while you read.

Built by **Howard Angel** (MS Finance, Quant concentration) as both a personal trading research
tool and a demonstration of quant + full-stack engineering.

![FLASH board](docs/screenshots/board-top.png)

## What it does

- **Real data first.** 2 years of daily OHLCV from Polygon.io. Every number the market already
  knows — price, ranges, volume, realized volatility — is *computed*, never asked of a model.
  Realized vol = stdev of daily log returns × √252, in 20-day rolling and calendar-month views.
- **AI for judgment only.** The computed facts are injected into a Claude agent prompt; the
  agent adds what genuinely requires reasoning — reverse-DCF intrinsic value, market-implied
  growth, a LONG/SHORT/HOLD call with entry/target/stop, key risks, news read, and bear/base/bull
  projections. The response **streams**, so panels populate progressively.
- **Focus workspace.** Nine research modules (overview, news, fundamentals, candlestick chart,
  volume study, 3D volatility matrix, trade plan, valuation, projections) that collapse and
  expand at a click — focus on one, keep the rest a click away.
- **Charts a trader would use.** TradingView-engine candlesticks with volume, plus opt-in
  studies: VWAP (default on), MACD (12,26,9), RSI (14). A three.js 3D volatility matrix shows
  the vol surface across days or months.
- **A track record that keeps score.** Every run is saved. The watchlist grades each past call
  with a **P&L-since-call** column — signed by direction, so a SHORT that fell reads positive.
  No memory-holing bad calls.

| Home — watchlist & track record | Chart focus mode |
| --- | --- |
| ![home](docs/screenshots/home-watchlist.png) | ![chart](docs/screenshots/chart-focus.png) |

## Architecture

```
ticker ──► /api/market/[ticker] ──► Polygon EOD (24h cache, in-flight dedup)
   │              │
   │              ▼
   │        server computes: realized vol · volume stats · ranges   ← FACTS
   │              │
   └──► /api/analyze ─── facts injected ──► Claude + web search     ← JUDGMENT
                  │
                  ▼  (streamed JSON, parsed progressively)
        workspace board ──► saved to history ──► watchlist P&L grading
```

**Stack:** Next.js 14 (App Router, TypeScript) · Anthropic API (streaming, web search) ·
Polygon.io · lightweight-charts · three.js · recharts · SQLite (dev) / Neon Postgres (prod)

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY and POLYGON_API_KEY
npm run dev                  # http://localhost:3000
```

Both keys stay server-side; the browser never talks to Polygon or Anthropic directly.

## Deploy

Ships to Vercel: connect the repo, add `ANTHROPIC_API_KEY` and `POLYGON_API_KEY`, and attach a
Neon Postgres database (sets `DATABASE_URL`, which switches the storage driver automatically).

## Disclaimer

FLASH is an educational research tool. All output is AI-generated analysis over end-of-day
data — not investment advice. See [/disclaimer](app/disclaimer/page.tsx) in the app.
