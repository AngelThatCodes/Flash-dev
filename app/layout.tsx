import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "FLASH — AI stock analysis terminal",
  description:
    "AI-powered stock analysis terminal: reverse DCF, trade signals, volume and volatility studies. Educational use only — not financial advice.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {/* site-wide footer — every route carries the disclaimer */}
        <footer
          style={{
            borderTop: "1px solid #16332E",
            padding: "12px 20px",
            fontSize: 10,
            color: "#5F7A73",
            letterSpacing: "0.08em",
            fontFamily:
              "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            position: "relative",
            zIndex: 1,
            background: "#040807",
          }}
        >
          <span>:: FLASH — educational research tool · AI-generated output · not financial advice</span>
          <Link href="/disclaimer" style={{ color: "#19C6AC", textDecoration: "none" }}>
            full disclaimer →
          </Link>
        </footer>
      </body>
    </html>
  );
}
