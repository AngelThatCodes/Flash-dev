import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FLASH — AI stock analysis terminal",
  description:
    "AI-powered stock analysis terminal: reverse DCF, trade signals, volume and volatility studies. Educational use only — not financial advice.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
