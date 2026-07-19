import { NextRequest, NextResponse } from "next/server";
import { listAnalyses, pnlSinceCall, saveAnalysis, type SavedPayload } from "@/lib/db";

/* POST: auto-save a completed run. GET: list past runs for a ticker,
   grading each call against the current price the client supplies. */

export async function POST(req: NextRequest) {
  let body: SavedPayload;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (!body?.market?.ticker || !body.market.currentPrice || !body.analysis) {
    return NextResponse.json({ error: "Missing market or analysis payload" }, { status: 400 });
  }
  const id = await saveAnalysis(body);
  return NextResponse.json({ id });
}

export async function GET(req: NextRequest) {
  const ticker = req.nextUrl.searchParams.get("ticker")?.trim() ?? "";
  const current = Number(req.nextUrl.searchParams.get("current")) || 0;
  if (!/^[A-Za-z.\-]{1,6}$/.test(ticker)) {
    return NextResponse.json({ error: "Invalid ticker" }, { status: 400 });
  }
  const rows = (await listAnalyses(ticker)).map((m) => ({
    ...m,
    pnlPct: current ? pnlSinceCall(m.recommendation, m.priceAtCall, current) : null,
  }));
  return NextResponse.json(rows);
}
