import Link from "next/link";
import { C, MONO } from "@/lib/theme";

export const metadata = { title: "FLASH — Disclaimer" };

const P = ({ children }: { children: React.ReactNode }) => (
  <p style={{ fontSize: 13, lineHeight: 1.9, color: C.text, margin: "0 0 16px" }}>{children}</p>
);

export default function Disclaimer() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        fontFamily: MONO,
        color: C.text,
        padding: "0 0 48px",
      }}
    >
      <div
        style={{
          borderBottom: `1px solid ${C.border}`,
          padding: "14px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Link
          href="/"
          style={{
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: "0.2em",
            color: C.amber,
            textDecoration: "none",
          }}
        >
          ⚡&nbsp;FLASH
        </Link>
        <div style={{ fontSize: 10, color: C.muted, letterSpacing: "0.1em" }}>DISCLAIMER</div>
      </div>

      <div style={{ maxWidth: 760, margin: "0 auto", padding: "32px 20px 0" }}>
        <div
          style={{
            fontSize: 11,
            letterSpacing: "0.16em",
            color: C.amber,
            textTransform: "uppercase",
            marginBottom: 18,
          }}
        >
          :: Not financial advice
        </div>

        <P>
          FLASH is an educational research tool built as a student project. It exists to
          demonstrate quantitative-finance and software engineering — not to tell anyone what to
          trade.
        </P>
        <P>
          Prices, volume, and volatility readings are computed from end-of-day exchange data
          (Polygon.io) and can lag intraday markets by a full session. Realized volatility is
          historical; it says nothing certain about future variance.
        </P>
        <P>
          News summaries and fundamentals are gathered by an AI agent via web search and may be
          incomplete, stale, or wrong. Valuations, trade signals (LONG / SHORT / HOLD), entry,
          target, and stop levels, and 5/10-year projections are model-generated scenarios — the
          output of a language model reasoning over the data above, not forecasts, and not
          recommendations.
        </P>
        <P>
          Nothing on this site constitutes investment advice, an offer, or a solicitation. Markets
          involve risk, including loss of principal. Do your own diligence and consult a licensed
          financial adviser before making investment decisions.
        </P>

        <Link
          href="/"
          style={{ fontSize: 12, color: C.amber, textDecoration: "none", letterSpacing: "0.1em" }}
        >
          ← back to the terminal
        </Link>
      </div>
    </div>
  );
}
