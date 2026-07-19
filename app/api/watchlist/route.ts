import { NextRequest, NextResponse } from "next/server";
import { addWatch, listWatch, pnlSinceCall } from "@/lib/db";
import { fetchDailyBars } from "@/lib/polygon";

/* GET: watchlist with latest call graded against a fresh close.
   Prices come from the 24h-cached Polygon fetch; a cold ticker that hits
   the rate limit just shows a null price rather than failing the list. */

export async function GET() {
  const rows = await listWatch();
  const out = [];
  for (const row of rows) {
    let current: number | null = null;
    try {
      const bars = await fetchDailyBars(row.ticker);
      current = bars[bars.length - 1].close;
    } catch {
      /* rate-limited or fetch failed — price stays null */
    }
    out.push({
      ...row,
      currentPrice: current,
      pnlPct:
        row.lastCall && current
          ? pnlSinceCall(row.lastCall.recommendation, row.lastCall.priceAtCall, current)
          : null,
    });
  }
  return NextResponse.json(out);
}

export async function POST(req: NextRequest) {
  let ticker: unknown;
  try {
    ({ ticker } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (typeof ticker !== "string" || !/^[A-Za-z.\-]{1,6}$/.test(ticker.trim())) {
    return NextResponse.json({ error: "Invalid ticker" }, { status: 400 });
  }
  await addWatch(ticker.trim());
  return NextResponse.json({ ok: true });
}
