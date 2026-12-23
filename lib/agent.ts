import type { MarketData } from "./types";
import { pct } from "./theme";
import { HORIZONS, buildForecast } from "./forecast";

/* Server-side only. Phase 2: the agent receives REAL computed stats and
   focuses on judgment — valuation, signal, projections, news — instead of
   data gathering. It never invents a number the API already provided. */

const factsBlock = (m: MarketData) => {
  const rangePos =
    m.week52High > m.week52Low
      ? ((m.currentPrice - m.week52Low) / (m.week52High - m.week52Low)) * 100
      : 50;
  const dayChange = ((m.currentPrice - m.prevClose) / m.prevClose) * 100;
  const volLatest = m.volDaily[m.volDaily.length - 1]?.v;
  const monthlyVols = m.volMonthly.map((x) => x.v);
  const volVsAvg = m.avgVolume > 0 ? ((m.latestVolume - m.avgVolume) / m.avgVolume) * 100 : 0;
  const forecast = buildForecast(m.bars);
  const ranges = forecast
    ? HORIZONS.map(({ id, days }) => {
        const { p10, p90 } = forecast.cone[days];
        return `${id} $${p10.toFixed(2)}–$${p90.toFixed(2)}`;
      }).join(", ")
    : null;
  return `COMPUTED MARKET FACTS for ${m.ticker} — real end-of-day exchange data. TRUST these; do NOT search for, re-derive, or contradict any of them:
- price: $${m.currentPrice.toFixed(2)} (${m.asOf} close), prev close $${m.prevClose.toFixed(2)} (day change ${pct(dayChange)})
- session: open $${m.open.toFixed(2)}, low $${m.dayLow.toFixed(2)}, high $${m.dayHigh.toFixed(2)}
- 52-week range: $${m.week52Low.toFixed(2)} – $${m.week52High.toFixed(2)} (price sits at ${rangePos.toFixed(0)}% of the range); 2-year high $${m.high2y.toFixed(2)}
- realized volatility (annualized, from daily log returns): latest 20-day ${volLatest ?? "—"}%; monthly range over last 12 months ${Math.min(...monthlyVols)}–${Math.max(...monthlyVols)}%
- volume (M shares): 1-year avg daily ${m.avgVolume}, latest session ${m.latestVolume} (${pct(volVsAvg)} vs avg), 1-year max ${m.maxVolume}
- statistical 80% price ranges (volatility model, no directional view): ${ranges ?? "not enough history"} — keep target and stop realistic for the holding window you have in mind
- next scheduled earnings (calendar estimate, may shift): ${
    m.earnings?.next
      ? `${m.earnings.next} (${Math.ceil((new Date(m.earnings.next + "T00:00:00Z").getTime() - Date.now()) / 86400000)} days out) — weigh gap risk in the trade plan if it lands before a reasonable holding window`
      : "none scheduled in the calendar feed"
  }`;
};

export const SCHEMA_PROMPT = (
  ticker: string,
  m: MarketData
) => `You are a quantitative equity research agent analyzing the stock ticker "${ticker}".

${factsBlock(m)}

Use web search ONLY for what the market data cannot provide: company identity, market cap, P/E, TTM revenue and growth, true all-time high (may predate the 2-year window), key fundamentals, and recent news.

Then produce your analysis:
1) A reverse-DCF style read: what revenue growth the current market price implies, and your estimate of intrinsic value per share.
2) A trade recommendation: LONG, SHORT, or HOLD, with entry, target, and stop levels — base ALL technical reasoning (range position, trend, volatility regime) on the computed facts above.
3) 5-year and 10-year price projections (bear / base / bull) and projected revenue with % change vs today.

Respond with ONLY a valid JSON object. No markdown, no backticks, no commentary before or after. Use this exact schema and FIELD ORDER (numbers as plain numbers, no $ or commas):

{
 "ticker": "${ticker.toUpperCase()}",
 "companyName": "",
 "marketCap": "",
 "peRatio": null,
 "revenueTTM": "",
 "revenueGrowthPct": 0,
 "allTimeHigh": 0,
 "recommendation": "LONG",
 "conviction": "MEDIUM",
 "entryPrice": 0,
 "targetPrice": 0,
 "stopLoss": 0,
 "rationale": "",
 "keySignals": ["", "", ""],
 "risks": ["", ""],
 "intrinsicValue": 0,
 "impliedGrowthPct": 0,
 "valuationSummary": "",
 "fundamentals": {"enterpriseValue": "", "evToEbitda": null, "forwardPE": null, "trailingPE": null, "pegRatio": null, "priceToBook": null, "priceToSales": null, "beta": null, "epsTTM": null, "dividendYieldPct": null},
 "news": [{"headline": "", "source": "", "when": "", "tone": "NEU"}],
 "projections": {
   "fiveYear": {"bear": 0, "base": 0, "bull": 0, "revenueBase": "", "revenueChangePct": 0},
   "tenYear": {"bear": 0, "base": 0, "bull": 0, "revenueBase": "", "revenueChangePct": 0}
 }
}

"allTimeHigh": the true all-time high from search; if it is below the 2-year high in the facts, use the 2-year high.
"fundamentals": key valuation metrics found via search; use null for anything you cannot source reliably. "enterpriseValue" is a short string like "3.9T".
"news": EXACTLY 4 recent headlines about the company from search, newest first. "when" is a short relative label like "2h" or "Jul 15". "tone" is POS, NEG, or NEU for the stock.
"valuationSummary": max 2 short sentences on what growth the market is pricing in vs. what is realistic.
"rationale": max 3 short sentences justifying the LONG/SHORT/HOLD call, referencing where price sits vs 52w range and intrinsic value.
Keep every string field brief. Output compact JSON on a single line with no line breaks.`;

/* Kick off a streaming completion; the route pipes text deltas to the client */
export async function streamAnalysis(ticker: string, m: MarketData): Promise<Response> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey.startsWith("sk-ant-...")) {
    throw new Error("ANTHROPIC_API_KEY is not set — add it to .env.local");
  }
  return fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 4000,
      stream: true,
      messages: [{ role: "user", content: SCHEMA_PROMPT(ticker, m) }],
      tools: [{ type: "web_search_20250305", name: "web_search" }],
    }),
  });
}
