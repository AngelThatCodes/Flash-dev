import { NextRequest, NextResponse } from "next/server";
import { removeWatch } from "@/lib/db";

export async function DELETE(_req: NextRequest, { params }: { params: { ticker: string } }) {
  const ticker = params.ticker?.trim() ?? "";
  if (!/^[A-Za-z.\-]{1,6}$/.test(ticker)) {
    return NextResponse.json({ error: "Invalid ticker" }, { status: 400 });
  }
  await removeWatch(ticker);
  return NextResponse.json({ ok: true });
}
