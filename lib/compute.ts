import type { DailyBar, HistoryPoint, MarketData, SeriesPoint } from "./types";

/* Pure market-stat computations over real daily bars.
   Realized volatility = stdev of daily log returns × sqrt(252) × 100 (annualized %).
   These are FACTS — computed, never asked of the model. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* "2026-06-22" -> "Jun 26", the label the MONTH volatility view uses */
export const monthLabel = (date: string) =>
  `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(2, 4)}`;

const toM = (shares: number) => shares / 1e6;

function stdev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (xs.length - 1);
  return Math.sqrt(variance);
}

/* r_t = ln(P_t / P_{t-1}); returns[i] is the return ending at bars[i+1] */
export function dailyLogReturns(closes: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) out.push(Math.log(closes[i] / closes[i - 1]));
    else out.push(0);
  }
  return out;
}

export function annualizedVol(returns: number[]): number {
  return stdev(returns) * Math.sqrt(252) * 100;
}

/* DAY view: 20-day rolling realized vol, one value per trading day, last `days` days */
export function rollingVolSeries(bars: DailyBar[], window = 20, days = 28): SeriesPoint[] {
  const closes = bars.map((b) => b.close);
  const returns = dailyLogReturns(closes); // returns[i] ends at bar i+1
  const out: SeriesPoint[] = [];
  // bar index i has label bars[i].date; its trailing window is returns[i-window .. i-1]
  for (let i = Math.max(window, 1); i < bars.length; i++) {
    const slice = returns.slice(i - window, i);
    const d = new Date(bars[i].date + "T00:00:00Z");
    out.push({
      p: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`,
      v: Math.round(annualizedVol(slice) * 10) / 10,
    });
  }
  return out.slice(-days);
}

/* MONTH view: realized vol computed from the returns within each calendar month */
export function monthlyVolSeries(bars: DailyBar[], months = 12): SeriesPoint[] {
  const byMonth = new Map<string, number[]>(); // "2026-06" -> returns in that month
  const closes = bars.map((b) => b.close);
  const returns = dailyLogReturns(closes);
  for (let i = 1; i < bars.length; i++) {
    const key = bars[i].date.slice(0, 7);
    if (!byMonth.has(key)) byMonth.set(key, []);
    byMonth.get(key)!.push(returns[i - 1]);
  }
  const keys = [...byMonth.keys()].sort();
  return keys
    .filter((k) => (byMonth.get(k) || []).length >= 5) // skip stub months
    .slice(-months)
    .map((k) => {
      return {
        p: monthLabel(k),
        v: Math.round(annualizedVol(byMonth.get(k)!) * 10) / 10,
      };
    });
}

/* Avg daily volume per month (M shares), last `months` calendar months */
export function monthlyVolumeSeries(bars: DailyBar[], months = 12): SeriesPoint[] {
  const byMonth = new Map<string, number[]>();
  for (const b of bars) {
    const key = b.date.slice(0, 7);
    if (!byMonth.has(key)) byMonth.set(key, []);
    byMonth.get(key)!.push(b.volume);
  }
  const keys = [...byMonth.keys()].sort();
  return keys
    .filter((k) => (byMonth.get(k) || []).length >= 5)
    .slice(-months)
    .map((k) => {
      const vols = byMonth.get(k)!;
      const [, m] = k.split("-").map(Number);
      return {
        p: MONTHS[m - 1],
        v: Math.round(toM(vols.reduce((a, b) => a + b, 0) / vols.length) * 10) / 10,
      };
    });
}

/* Full daily close series for the price chart, labels like "Jan 3 '25" */
export function priceHistory(bars: DailyBar[]): HistoryPoint[] {
  return bars.map((b) => {
    const d = new Date(b.date + "T00:00:00Z");
    return {
      period: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()} '${String(d.getUTCFullYear()).slice(2)}`,
      price: b.close,
    };
  });
}

export function computeMarketData(ticker: string, bars: DailyBar[]): MarketData {
  if (bars.length < 30) throw new Error("Not enough price history for this ticker");
  const latest = bars[bars.length - 1];
  const oneYearAgo = new Date(latest.date + "T00:00:00Z");
  oneYearAgo.setUTCFullYear(oneYearAgo.getUTCFullYear() - 1);
  const yearBars = bars.filter((b) => new Date(b.date + "T00:00:00Z") >= oneYearAgo);

  const yearVolumes = yearBars.map((b) => b.volume);
  return {
    ticker: ticker.toUpperCase(),
    asOf: latest.date,
    currentPrice: latest.close,
    prevClose: bars[bars.length - 2].close,
    open: latest.open,
    dayHigh: latest.high,
    dayLow: latest.low,
    week52High: Math.max(...yearBars.map((b) => b.high)),
    week52Low: Math.min(...yearBars.map((b) => b.low)),
    high2y: Math.max(...bars.map((b) => b.high)),
    bars,
    history: priceHistory(bars),
    avgVolume: Math.round(toM(yearVolumes.reduce((a, b) => a + b, 0) / yearVolumes.length) * 10) / 10,
    latestVolume: Math.round(toM(latest.volume) * 10) / 10,
    maxVolume: Math.round(toM(Math.max(...yearVolumes)) * 10) / 10,
    volumeSeries: monthlyVolumeSeries(bars),
    volDaily: rollingVolSeries(bars),
    volMonthly: monthlyVolSeries(bars),
  };
}
