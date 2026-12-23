/* One daily OHLCV bar from Polygon (volume in raw shares) */
export type DailyBar = {
  date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

/* Earnings dates from the calendar feed — past flags accumulate in the db */
export type EarningsInfo = {
  dates: string[]; // reported announcement dates on record (YYYY-MM-DD)
  next: string | null; // next scheduled date — an estimate until the company confirms
};

/* FACTS computed server-side from real daily bars — never agent-estimated */
export type MarketData = {
  ticker: string;
  asOf: string; // date of latest bar
  currentPrice: number; // latest close
  prevClose: number;
  open: number; // latest session
  dayHigh: number;
  dayLow: number;
  week52High: number;
  week52Low: number;
  high2y: number; // highest close in the 2y window (floor for ATH)
  bars: DailyBar[]; // full 2y OHLCV — feeds the candlestick chart + studies
  earnings?: EarningsInfo; // absent when the calendar feed is unavailable
  history: HistoryPoint[]; // full daily closes
  avgVolume: number; // avg daily volume, past year (M shares)
  latestVolume: number; // most recent session (M shares)
  maxVolume: number; // highest single session, past year (M shares)
  volumeSeries: SeriesPoint[]; // avg daily volume per month, last 12 months
  volDaily: SeriesPoint[]; // 20d rolling realized vol, last 28 trading days
  volMonthly: SeriesPoint[]; // per-calendar-month realized vol, last 12 months
};

export type Scenario = {
  bear: number;
  base: number;
  bull: number;
  revenueBase: string;
  revenueChangePct: number;
};

export type SeriesPoint = { p: string; v: number; earnings?: string };

export type HistoryPoint = { period: string; price: number };

export type Recommendation = "LONG" | "SHORT" | "HOLD";

/* Agent-researched key metrics (web search) — null where nothing reliable found.
   Phase 2 moves what it can to a real fundamentals source. */
export type Fundamentals = {
  enterpriseValue: string;
  evToEbitda: number | null;
  forwardPE: number | null;
  trailingPE: number | null;
  pegRatio: number | null;
  priceToBook: number | null;
  priceToSales: number | null;
  beta: number | null;
  epsTTM: number | null;
  dividendYieldPct: number | null;
};

export type NewsItem = {
  headline: string;
  source: string;
  when: string;
  tone: "POS" | "NEG" | "NEU";
};

export type Analysis = {
  ticker: string;
  companyName: string;
  currentPrice: number;
  priceAsOf: string;
  week52High: number;
  week52Low: number;
  allTimeHigh: number;
  marketCap: string;
  peRatio: number | null;
  revenueTTM: string;
  revenueGrowthPct: number;
  history: HistoryPoint[];
  intrinsicValue: number;
  impliedGrowthPct: number;
  valuationSummary: string;
  recommendation: Recommendation;
  conviction: string;
  entryPrice: number;
  targetPrice: number;
  stopLoss: number;
  rationale: string;
  keySignals: string[];
  risks: string[];
  fundamentals: Fundamentals;
  news: NewsItem[];
  avgVolume: number;
  latestVolume: number;
  maxVolume: number;
  volumeSeries: SeriesPoint[];
  volMonthly: SeriesPoint[];
  volDaily: SeriesPoint[];
  projections: {
    fiveYear: Scenario;
    tenYear: Scenario;
  };
};
