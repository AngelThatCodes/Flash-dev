import { NextRequest, NextResponse } from "next/server";
import { fetchAnalysis } from "@/lib/agent";

export const maxDuration = 120; // agent runs with web search can take a while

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
  try {
    const analysis = await fetchAnalysis(ticker.trim());
    return NextResponse.json(analysis);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Analysis failed. Try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
