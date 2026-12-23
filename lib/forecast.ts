import type { DailyBar } from "./types";
import { rsiSeries } from "./indicators";

/* Client-safe predictive analysis over real daily closes. Deterministic: the
   random seed comes from the data, so a saved read always shows the same numbers.

   Range model: filtered historical simulation. EWMA volatility (0.94) standardizes
   past daily returns; those residuals are resampled onto a volatility path that
   decays toward the stock's long-run level. Log drift is fixed at zero because two
   years of data cannot estimate it, so the model forecasts range, not direction. */

const LAMBDA = 0.94;
const REVERSION = 0.97;
const WARMUP = 20;
const MIN_BARS = 80;
const PATHS = 4000;

export const HORIZONS = [
  { id: "1W", days: 5 },
  { id: "1M", days: 21 },
  { id: "3M", days: 63 },
] as const;
export const MAX_DAYS = 63;

type Model = { price: number; residuals: number[]; dailyVol: number[] };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seedFrom = (bars: DailyBar[]) => {
  const last = bars[bars.length - 1];
  return Array.from(`${last.date}|${last.close}|${bars.length}`).reduce(
    (h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619),
    2166136261
  );
};

function fit(closes: number[]): Model {
  const r = closes.slice(1).map((c, i) => Math.log(c / closes[i]));
  const longRun = r.reduce((s, x) => s + x * x, 0) / r.length;
  let v = r.slice(0, WARMUP).reduce((s, x) => s + x * x, 0) / WARMUP;
  const z: number[] = [];
  for (let i = WARMUP; i < r.length; i++) {
    z.push(v > 0 ? r[i] / Math.sqrt(v) : 0);
    v = LAMBDA * v + (1 - LAMBDA) * r[i] * r[i];
  }
  const mean = z.reduce((s, x) => s + x, 0) / z.length;
  const sd = Math.sqrt(z.reduce((s, x) => s + (x - mean) ** 2, 0) / z.length) || 1;
  return {
    price: closes[closes.length - 1],
    residuals: z.map((x) => (x - mean) / sd),
    dailyVol: Array.from({ length: MAX_DAYS }, (_, h) =>
      Math.sqrt(longRun + (v - longRun) * REVERSION ** h)
    ),
  };
}

/* Cumulative log returns, row = path, column = day */
function simulate(model: Model, paths: number, rand: () => number): Float64Array {
  const out = new Float64Array(paths * MAX_DAYS);
  const { residuals: z, dailyVol } = model;
  for (let p = 0; p < paths; p++) {
    let x = 0;
    for (let d = 0; d < MAX_DAYS; d++) {
      x += dailyVol[d] * z[(rand() * z.length) | 0];
      out[p * MAX_DAYS + d] = x;
    }
  }
  return out;
}

function sortedDay(sim: Float64Array, day: number): Float64Array {
  const col = new Float64Array(sim.length / MAX_DAYS);
  for (let p = 0; p < col.length; p++) col[p] = sim[p * MAX_DAYS + day - 1];
  return col.sort();
}
const quantile = (sorted: Float64Array, q: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

export type ConePoint = {
  day: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
};
export type Forecast = {
  price: number;
  cone: ConePoint[]; // day 0..MAX_DAYS
  annualVol: (days: number) => number; // average forecast vol over the horizon, %
  model: Model;
  sim: Float64Array;
  seed: number;
};

export function buildForecast(bars: DailyBar[]): Forecast | null {
  if (bars.length < MIN_BARS) return null;
  const model = fit(bars.map((b) => b.close));
  const seed = seedFrom(bars);
  const sim = simulate(model, PATHS, rng(seed));
  const px = (x: number) => model.price * Math.exp(x);
  const p = model.price;
  const cone: ConePoint[] = [{ day: 0, p10: p, p25: p, p50: p, p75: p, p90: p }];
  for (let day = 1; day <= MAX_DAYS; day++) {
    const s = sortedDay(sim, day);
    cone.push({
      day,
      p10: px(quantile(s, 0.1)),
      p25: px(quantile(s, 0.25)),
      p50: px(quantile(s, 0.5)),
      p75: px(quantile(s, 0.75)),
      p90: px(quantile(s, 0.9)),
    });
  }
  return {
    price: p,
    cone,
    annualVol: (days) =>
      Math.sqrt((model.dailyVol.slice(0, days).reduce((s, v) => s + v * v, 0) / days) * 252) * 100,
    model,
    sim,
    seed,
  };
}

export type TradeOdds = {
  target: number; // probability the target trades first, 0..1
  stop: number;
  neither: number;
  rewardRisk: number;
  breakeven: number; // win rate at which the trade makes nothing
};

/* Which level trades first, from today's price. A Brownian bridge covers moves
   between closes; a day that could have hit both counts as the stop. */
export function tradeOdds(
  f: Forecast,
  days: number,
  target: number,
  stop: number
): TradeOdds | null {
  const { price, model, sim } = f;
  if (!(target > 0) || !(stop > 0) || (target - price) * (stop - price) >= 0) return null;
  const a = Math.log(target / price);
  const b = Math.log(stop / price);
  const rand = rng(f.seed ^ 0x9e3779b9);
  const paths = sim.length / MAX_DAYS;
  const touched = (level: number, x0: number, x1: number, v: number) => {
    const d0 = (level - x0) * Math.sign(level);
    const d1 = (level - x1) * Math.sign(level);
    return d1 <= 0 || rand() < Math.exp((-2 * d0 * d1) / v);
  };
  let nTarget = 0;
  let nStop = 0;
  for (let p = 0; p < paths; p++) {
    let x0 = 0;
    for (let d = 0; d < days; d++) {
      const x1 = sim[p * MAX_DAYS + d];
      const v = model.dailyVol[d] ** 2;
      if (touched(b, x0, x1, v)) {
        nStop++;
        break;
      }
      if (touched(a, x0, x1, v)) {
        nTarget++;
        break;
      }
      x0 = x1;
    }
  }
  const reward = Math.abs(target - price);
  const risk = Math.abs(price - stop);
  return {
    target: nTarget / paths,
    stop: nStop / paths,
    neither: 1 - (nTarget + nStop) / paths,
    rewardRisk: reward / risk,
    breakeven: risk / (risk + reward),
  };
}

export type Calibration = { days: number; held: number; checks: number; independent: number };

/* Walk forward through history: refit on data up to each date, then see whether
   the real close landed inside that day's 80% range. */
export function calibrate(bars: DailyBar[]): Calibration[] {
  const closes = bars.map((b) => b.close);
  const start = 120;
  const tally = HORIZONS.map((h) => ({ days: h.days, hits: 0, checks: 0 }));
  if (closes.length <= start) return [];
  const rand = rng(seedFrom(bars) ^ 0x51ed270b);
  for (let t = start; t + HORIZONS[0].days < closes.length; t += 5) {
    const sim = simulate(fit(closes.slice(0, t + 1)), 400, rand);
    for (const row of tally) {
      if (t + row.days >= closes.length) continue;
      const s = sortedDay(sim, row.days);
      const actual = Math.log(closes[t + row.days] / closes[t]);
      row.checks++;
      if (actual >= quantile(s, 0.1) && actual <= quantile(s, 0.9)) row.hits++;
    }
  }
  return tally.map((r) => ({
    days: r.days,
    checks: r.checks,
    held: r.checks ? r.hits / r.checks : 0,
    independent: Math.floor((closes.length - start) / r.days),
  }));
}

export type SignalRow = {
  name: string;
  state: string;
  samples: number;
  upRate: number; // share of past occurrences that closed higher after the horizon
  baseRate: number; // same, over every day in the window
  avgReturn: number; // %
  verdict: "LEANS UP" | "LEANS DOWN" | "NO EDGE" | "TOO FEW";
};

/* What happened after past days that looked like today. Forward windows overlap,
   so significance uses the number of independent windows, not raw samples. */
export function signalTest(bars: DailyBar[], days: number): SignalRow[] {
  const c = bars.map((b) => b.close);
  const last = c.length - 1;
  const warm = 50;
  if (last - days <= warm) return [];
  const sma50 = c.map((_, i) =>
    i >= warm - 1 ? c.slice(i - warm + 1, i + 1).reduce((s, x) => s + x, 0) / warm : NaN
  );
  const rsi = rsiSeries(bars).map((p) => p.value);
  const rsiAt = (i: number) => rsi[i - (c.length - rsi.length)];
  const avgVol = (i: number) => bars.slice(i - 19, i + 1).reduce((s, b) => s + b.volume, 0) / 20;

  const signals: { name: string; at: (i: number) => string }[] = [
    { name: "Trend vs 50-day average", at: (i) => (c[i] >= sma50[i] ? "ABOVE" : "BELOW") },
    { name: "20-day momentum", at: (i) => (c[i] >= c[i - 20] ? "RISING" : "FALLING") },
    {
      name: "RSI (14)",
      at: (i) => (rsiAt(i) >= 70 ? "OVERBOUGHT" : rsiAt(i) <= 30 ? "OVERSOLD" : "NEUTRAL"),
    },
    {
      name: "Volume vs 20-day average",
      at: (i) => (bars[i].volume >= 1.5 * avgVol(i) ? "SURGE" : "NORMAL"),
    },
  ];

  const idx = Array.from({ length: last - days - warm + 1 }, (_, k) => k + warm);
  const fwd = (i: number) => c[i + days] / c[i] - 1;
  const upShare = (xs: number[]) => xs.filter((i) => fwd(i) > 0).length / xs.length;
  const base = upShare(idx);

  return signals.map(({ name, at }) => {
    const state = at(last);
    const match = idx.filter((i) => at(i) === state);
    const nEff = match.length / days;
    const up = match.length ? upShare(match) : 0;
    // the matching days are part of the baseline, which shrinks the expected gap
    const overlap = 1 - match.length / idx.length;
    const margin = 1.96 * Math.sqrt(((base * (1 - base)) / Math.max(nEff, 1)) * overlap);
    return {
      name,
      state,
      samples: match.length,
      upRate: up,
      baseRate: base,
      avgReturn: match.length ? (match.reduce((s, i) => s + fwd(i), 0) / match.length) * 100 : 0,
      verdict:
        nEff < 8
          ? "TOO FEW"
          : Math.abs(up - base) <= margin
            ? "NO EDGE"
            : up > base
              ? "LEANS UP"
              : "LEANS DOWN",
    };
  });
}
