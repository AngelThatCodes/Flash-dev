# FLASH — Target Architecture

## Stack
- **Frontend:** Next.js 14 (App Router), React, recharts (2D), three.js (3D matrix),
  lightweight-charts (candles, Phase 4)
- **Backend:** Next.js API routes (server-side only for keys)
- **Data:** Polygon.io free tier — end-of-day OHLCV, 5 calls/min, 2 years history
- **AI:** Anthropic API (claude-sonnet) for interpretation: DCF reasoning, trade
  signal narrative, projections
- **Storage:** Vercel KV (simplest) or SQLite + Prisma (if self-hosting)
- **Deploy:** Vercel

## Data flow per RUN
```
User enters ticker
        │
        ▼
/api/market/[ticker] ──► Polygon: 2y daily OHLCV (cached 24h)
        │
        ▼
Server computes:                     ┌──────────────────────────────┐
  • realized vol (daily/monthly)     │ These are FACTS — computed,  │
  • volume stats (avg/latest/max)    │ not asked of the model.      │
  • 52w high/low, ATH, range pos     └──────────────────────────────┘
        │
        ▼
/api/analyze ──► Claude (with computed facts + web search for news/fundamentals)
        │        Returns: intrinsic value, implied growth, LONG/SHORT/HOLD,
        │        entry/target/stop, rationale, 5/10-yr scenarios
        ▼
Dashboard renders: real data in charts, agent output in trade plan/valuation
        │
        ▼
Analysis saved to storage (Phase 3) with timestamp for track record
```

## Key principle
Numbers the market already knows (prices, volume, volatility) come from data.
Judgment (valuation, signal, scenarios) comes from the agent. Never let the
agent invent a number the API can provide.

## Volatility math (Phase 1)
- daily log return: r_t = ln(P_t / P_{t-1})
- realized vol (window w): stdev(r) over w days × sqrt(252) × 100
- DAY view: 20-day rolling vol, last 28 trading days
- MONTH view: vol computed per calendar month, last 12 months

## Env vars
- `ANTHROPIC_API_KEY` — server only
- `POLYGON_API_KEY` — server only
- `FINNHUB_API_KEY` — server only, optional (earnings dates; the board works without it)
