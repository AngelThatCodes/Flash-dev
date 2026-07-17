/* One daily OHLCV bar from Polygon (volume in raw shares) */
export type DailyBar = {
  date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

/* FACTS computed server-side from real daily bars — never agent-estimated */
export type MarketData = {
  ticker: string;
  asOf: string; // date of latest bar
  currentPrice: number; // latest close
  week52High: number;
  week52Low: number;
  high2y: number; // highest close in the 2y window (floor for ATH)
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

export type SeriesPoint = { p: string; v: number };

export type HistoryPoint = { period: string; price: number };

export type Recommendation = "LONG" | "SHORT" | "HOLD";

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
