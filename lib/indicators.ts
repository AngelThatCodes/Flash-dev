import type { DailyBar } from "./types";

/* Client-safe chart studies — deterministic transforms of real OHLCV bars.
   All series align to bar dates (YYYY-MM-DD, lightweight-charts time keys). */

export type LinePoint = { time: string; value: number };
export type HistPoint = { time: string; value: number; color: string };

export function emaSeries(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      out.push(null);
      continue;
    }
    if (prev === null) {
      prev = values.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period;
    } else {
      prev = values[i] * k + prev * (1 - k);
    }
    out.push(prev);
  }
  return out;
}

/* Rolling VWAP: sum(typicalPrice x volume) / sum(volume) over the window.
   (True session VWAP needs intraday data; this is the daily-chart analogue.) */
export function vwapSeries(bars: DailyBar[], window = 20): LinePoint[] {
  const out: LinePoint[] = [];
  let pvSum = 0;
  let vSum = 0;
  const pv: number[] = [];
  const vv: number[] = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const tp = (b.high + b.low + b.close) / 3;
    pv.push(tp * b.volume);
    vv.push(b.volume);
    pvSum += tp * b.volume;
    vSum += b.volume;
    if (pv.length > window) {
      pvSum -= pv[pv.length - window - 1];
      vSum -= vv[vv.length - window - 1];
    }
    if (i >= window - 1 && vSum > 0) {
      out.push({ time: b.date, value: pvSum / vSum });
    }
  }
  return out;
}

/* MACD (12, 26, 9): line, signal, and histogram colored by sign */
export function macdSeries(
  bars: DailyBar[],
  histUp: string,
  histDown: string
): { macd: LinePoint[]; signal: LinePoint[]; hist: HistPoint[] } {
  const closes = bars.map((b) => b.close);
  const e12 = emaSeries(closes, 12);
  const e26 = emaSeries(closes, 26);
  const macdRaw: (number | null)[] = closes.map((_, i) =>
    e12[i] !== null && e26[i] !== null ? (e12[i] as number) - (e26[i] as number) : null
  );
  const firstIdx = macdRaw.findIndex((v) => v !== null);
  const dense = macdRaw.slice(firstIdx) as number[];
  const signalDense = emaSeries(dense, 9);

  const macd: LinePoint[] = [];
  const signal: LinePoint[] = [];
  const hist: HistPoint[] = [];
  for (let i = 0; i < dense.length; i++) {
    const time = bars[firstIdx + i].date;
    macd.push({ time, value: dense[i] });
    const s = signalDense[i];
    if (s !== null) {
      signal.push({ time, value: s });
      const h = dense[i] - s;
      hist.push({ time, value: h, color: h >= 0 ? histUp : histDown });
    }
  }
  return { macd, signal, hist };
}

/* RSI (14), Wilder's smoothing */
export function rsiSeries(bars: DailyBar[], period = 14): LinePoint[] {
  const closes = bars.map((b) => b.close);
  const out: LinePoint[] = [];
  if (closes.length <= period) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const chg = closes[i] - closes[i - 1];
    if (chg >= 0) avgGain += chg;
    else avgLoss -= chg;
  }
  avgGain /= period;
  avgLoss /= period;
  const push = (i: number) => {
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    out.push({ time: bars[i].date, value: rsi });
  };
  push(period);
  for (let i = period + 1; i < closes.length; i++) {
    const chg = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(chg, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-chg, 0)) / period;
    push(i);
  }
  return out;
}
