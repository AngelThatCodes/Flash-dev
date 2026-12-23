import { addEarningsDates, listEarningsDates } from "./db";
import type { EarningsInfo } from "./types";

/* Server-side only. Finnhub's free tier covers upcoming dates plus roughly the
   last month. Upcoming dates are estimates that move, so they are never stored;
   only dates that have reported (epsActual present) are, and those accumulate
   into the historical chart flags. */

type CacheEntry = { promise: Promise<EarningsInfo>; fetchedAt: number };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 24 * 60 * 60 * 1000;

type CalendarRow = { date: string; epsActual: number | null };

const isoDaysFromNow = (days: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

async function fetchCalendar(key: string): Promise<CalendarRow[]> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) throw new Error("FINNHUB_API_KEY is not set");
  const url =
    `https://finnhub.io/api/v1/calendar/earnings?from=${isoDaysFromNow(-30)}` +
    `&to=${isoDaysFromNow(180)}&symbol=${encodeURIComponent(key)}&token=${apiKey}`;
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Earnings calendar request failed (${res.status})`);
  const data = await res.json();
  return ((data.earningsCalendar || []) as Partial<CalendarRow>[])
    .filter((r): r is CalendarRow => /^\d{4}-\d{2}-\d{2}$/.test(r.date ?? ""))
    .map((r) => ({ date: r.date, epsActual: r.epsActual ?? null }));
}

async function load(key: string): Promise<EarningsInfo> {
  const today = isoDaysFromNow(0);
  let rows: CalendarRow[] = [];
  try {
    rows = await fetchCalendar(key);
  } catch {
    cache.delete(key); // stored flags still serve; retry the feed on the next run
  }

  const reported = rows.filter((r) => r.epsActual !== null && r.date <= today).map((r) => r.date);
  if (reported.length) await addEarningsDates(key, reported);

  const upcoming = rows
    .filter((r) => r.epsActual === null && r.date >= today)
    .map((r) => r.date)
    .sort();
  return { dates: await listEarningsDates(key), next: upcoming[0] ?? null };
}

export function fetchEarnings(ticker: string): Promise<EarningsInfo> {
  const key = ticker.toUpperCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.fetchedAt < TTL_MS) return hit.promise;

  const promise = load(key).catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { promise, fetchedAt: Date.now() });
  return promise;
}
