import type { Analysis, Scenario } from "./types";

/* Client-safe parsing + normalization for the streamed agent payload.
   No secrets here — this runs in the browser to parse partial JSON as it
   arrives so panels can populate progressively. */

/* Try to salvage a truncated JSON payload by closing open strings/brackets */
export function repairJson(raw: string): string {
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

/* Parse whatever JSON has streamed so far (possibly truncated mid-field) */
export function extractAnalysis(text: string): Partial<Analysis> | null {
  const clean = text.replace(/```json|```/g, "").trim();
  const start = clean.indexOf("{");
  if (start === -1) return null;
  const end = clean.lastIndexOf("}");
  const slice = end > start ? clean.slice(start, end + 1) : clean.slice(start);
  try {
    return JSON.parse(slice);
  } catch {
    /* truncated — structural repair */
  }
  try {
    return JSON.parse(repairJson(clean.slice(start)));
  } catch {
    return null;
  }
}

/* Fill any gaps so the UI never crashes on a partial payload */
export function normalizeAnalysis(d: Partial<Analysis>, ticker: string): Analysis {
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
