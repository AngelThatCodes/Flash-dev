import { NextRequest, NextResponse } from "next/server";
import { getAnalysis } from "@/lib/db";

/* Full saved payload — used to re-open a past read instantly */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const row = await getAnalysis(id);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(row);
}
