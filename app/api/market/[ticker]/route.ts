import { NextRequest, NextResponse } from "next/server";
import { fetchDailyBars } from "@/lib/polygon";
import { computeMarketData } from "@/lib/compute";
import { fetchEarnings } from "@/lib/earnings";

export async function GET(
  _req: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const ticker = params.ticker?.trim() ?? "";
  if (!/^[A-Za-z.\-]{1,6}$/.test(ticker)) {
    return NextResponse.json({ error: "Invalid ticker" }, { status: 400 });
  }
  try {
    // earnings are enrichment — never let the calendar feed fail the board
    const [bars, earnings] = await Promise.all([
      fetchDailyBars(ticker),
      fetchEarnings(ticker).catch(() => undefined),
    ]);
    return NextResponse.json({ ...computeMarketData(ticker, bars), earnings });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Market data fetch failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
