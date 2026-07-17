import type { Analysis, Scenario } from "./types";

/* Server-side only: builds the research prompt, calls the Anthropic API, and
   normalizes the payload. Phase 0 keeps the prototype's agent-estimated data;
   Phase 1 replaces prices/volume/volatility with real Polygon data. */

const SCHEMA_PROMPT = (
  ticker: string
) => `You are a quantitative equity research agent. Research the stock ticker "${ticker}" using web search. Find the CURRENT stock price, 52-week high/low, all-time high, market cap, P/E, trailing-twelve-month revenue, and approximate historical prices.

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
 "fundamentals": {"enterpriseValue": "", "evToEbitda": null, "forwardPE": null, "trailingPE": null, "pegRatio": null, "priceToBook": null, "priceToSales": null, "beta": null, "epsTTM": null, "dividendYieldPct": null},
 "news": [{"headline": "", "source": "", "when": "", "tone": "NEU"}],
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
"fundamentals": key valuation metrics found via search; use null for anything you cannot source reliably. "enterpriseValue" is a short string like "3.9T".
"news": EXACTLY 4 recent headlines about the company from search, newest first. "when" is a short relative label like "2h" or "Jul 15". "tone" is POS, NEG, or NEU for the stock.
"valuationSummary": max 2 short sentences on what growth the market is pricing in vs. what is realistic.
"rationale": max 3 short sentences justifying the LONG/SHORT/HOLD call, referencing where price sits vs 52w range and intrinsic value.
Keep every string field brief. Output compact JSON on a single line with no line breaks.`;

/* Try to salvage a truncated JSON payload by closing open strings/brackets */
function repairJson(raw: string): string {
  let s = raw;
  let inStr = false,
    esc = false;
  const stack: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === "\\") {
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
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

async function fetchAnalysisOnce(ticker: string): Promise<Partial<Analysis>> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey.startsWith("sk-ant-...")) {
    throw new Error("ANTHROPIC_API_KEY is not set — add it to .env.local");
  }
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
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
    .filter((b: { type: string }) => b.type === "text")
    .map((b: { text: string }) => b.text)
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

export async function fetchAnalysis(ticker: string): Promise<Analysis> {
  let d: Partial<Analysis>;
  try {
    d = await fetchAnalysisOnce(ticker);
  } catch (e) {
    if (e instanceof Error && e.message.includes("ANTHROPIC_API_KEY")) throw e;
    // one automatic retry — transient truncation/format issues usually clear
    d = await fetchAnalysisOnce(ticker);
  }
  // normalize: fill any gaps so the UI never crashes on a partial payload
  const scen = (s?: Partial<Scenario>): Scenario => ({
    bear: 0,
    base: 0,
    bull: 0,
    revenueBase: "—",
    revenueChangePct: 0,
    ...(s || {}),
  });
  return {
    companyName: "",
    currentPrice: 0,
    priceAsOf: "latest",
    week52High: 0,
    week52Low: 0,
    allTimeHigh: 0,
    marketCap: "—",
    peRatio: null,
    revenueTTM: "—",
    revenueGrowthPct: 0,
    history: [],
    intrinsicValue: 0,
    impliedGrowthPct: 0,
    valuationSummary: "",
    recommendation: "HOLD",
    conviction: "MEDIUM",
    entryPrice: 0,
    targetPrice: 0,
    stopLoss: 0,
    rationale: "",
    keySignals: [],
    risks: [],
    news: [],
    avgVolume: 0,
    latestVolume: 0,
    maxVolume: 0,
    volumeSeries: [],
    volMonthly: [],
    volDaily: [],
    ...d,
    ticker: (d.ticker || ticker).toUpperCase(),
    fundamentals: {
      enterpriseValue: "—",
      evToEbitda: null,
      forwardPE: null,
      trailingPE: null,
      pegRatio: null,
      priceToBook: null,
      priceToSales: null,
      beta: null,
      epsTTM: null,
      dividendYieldPct: null,
      ...(d.fundamentals || {}),
    },
    projections: {
      fiveYear: scen(d.projections?.fiveYear),
      tenYear: scen(d.projections?.tenYear),
    },
  };
}
