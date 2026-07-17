import type { DailyBar } from "./types";

/* Server-side only. Polygon.io free tier: end-of-day OHLCV, 5 calls/min.
   One aggregates call returns the full 2-year window; results are cached
   24h per ticker so repeat RUNs never touch the rate limit. */

type CacheEntry = { bars: DailyBar[]; fetchedAt: number };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 24 * 60 * 60 * 1000;

type PolygonAgg = { t: number; o: number; h: number; l: number; c: number; v: number };

export async function fetchDailyBars(ticker: string): Promise<DailyBar[]> {
  const key = ticker.toUpperCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.fetchedAt < TTL_MS) return hit.bars;

  const apiKey = process.env.POLYGON_API_KEY;
  if (!apiKey || apiKey === "...") {
    throw new Error("POLYGON_API_KEY is not set — add it to .env.local");
  }

  const to = new Date().toISOString().slice(0, 10);
  const fromD = new Date();
  fromD.setUTCFullYear(fromD.getUTCFullYear() - 2);
  const from = fromD.toISOString().slice(0, 10);

  const url =
    `https://api.polygon.io/v2/aggs/ticker/${encodeURIComponent(key)}/range/1/day/${from}/${to}` +
    `?adjusted=true&sort=asc&limit=50000&apiKey=${apiKey}`;

  const res = await fetch(url);
  if (res.status === 429) {
    throw new Error("Polygon rate limit hit (5 calls/min on free tier) — wait a minute and retry");
  }
  if (!res.ok) throw new Error(`Market data request failed (${res.status})`);
  const data = await res.json();
  if (data.status === "ERROR") throw new Error(data.error || "Polygon returned an error");
  const results: PolygonAgg[] = data.results || [];
  if (!results.length) throw new Error(`No price data for "${key}" — is the ticker right?`);

  const bars: DailyBar[] = results.map((r) => ({
    date: new Date(r.t).toISOString().slice(0, 10),
    open: r.o,
    high: r.h,
    low: r.l,
    close: r.c,
    volume: r.v,
  }));

  cache.set(key, { bars, fetchedAt: Date.now() });
  return bars;
}
