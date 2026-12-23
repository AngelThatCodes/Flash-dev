import { NextRequest, NextResponse } from "next/server";
import { fetchDailyBars } from "@/lib/polygon";
import { computeMarketData } from "@/lib/compute";
import { fetchEarnings } from "@/lib/earnings";
import { streamAnalysis } from "@/lib/agent";

export const maxDuration = 120; // agent runs with web search can take a while

/* Streams the agent's raw JSON text to the client as it is generated.
   The client parses the partial payload progressively (lib/normalize.ts)
   so panels populate one by one instead of waiting for the full response. */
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
  const t = ticker.trim().toUpperCase();

  try {
    // same promises the /api/market route shares — one upstream call per ticker
    const [bars, earnings] = await Promise.all([
      fetchDailyBars(t),
      fetchEarnings(t).catch(() => undefined),
    ]);
    const m = { ...computeMarketData(t, bars), earnings };

    const upstream = await streamAnalysis(t, m);
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: `Agent request failed (${upstream.status})` },
        { status: 502 }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const reader = upstream.body.getReader();

    const stream = new ReadableStream({
      async start(controller) {
        let buf = "";
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            // Anthropic SSE: forward only text deltas
            let nl;
            while ((nl = buf.indexOf("\n")) >= 0) {
              const line = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (!line.startsWith("data:")) continue;
              try {
                const ev = JSON.parse(line.slice(5).trim());
                if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
                  controller.enqueue(encoder.encode(ev.delta.text));
                }
              } catch {
                /* keepalives / partial SSE frames — skip */
              }
            }
          }
        } finally {
          controller.close();
        }
      },
      cancel() {
        reader.cancel();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Analysis failed. Try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
