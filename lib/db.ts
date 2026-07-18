import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import type { Analysis, MarketData, Recommendation } from "./types";

/* Server-side only. SQLite for local dev; the exported functions are the
   storage contract — Phase 5 swaps the backend (Vercel Postgres/KV) without
   touching callers. File lives in ./data (git-ignored). */

declare global {
  // survive Next.js dev hot reloads without leaking handles
  // eslint-disable-next-line no-var
  var __flashDb: Database.Database | undefined;
}

function getDb(): Database.Database {
  if (globalThis.__flashDb) return globalThis.__flashDb;
  const dir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const db = new Database(path.join(dir, "flash.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticker TEXT NOT NULL,
      created_at TEXT NOT NULL,
      price_at_call REAL NOT NULL,
      recommendation TEXT NOT NULL,
      conviction TEXT,
      entry REAL,
      target REAL,
      stop REAL,
      intrinsic REAL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_analyses_ticker ON analyses (ticker, created_at DESC);
    CREATE TABLE IF NOT EXISTS watchlist (
      ticker TEXT PRIMARY KEY,
      added_at TEXT NOT NULL
    );
  `);
  globalThis.__flashDb = db;
  return db;
}

export type SavedPayload = { market: MarketData; analysis: Partial<Analysis> };

export type AnalysisMeta = {
  id: number;
  ticker: string;
  createdAt: string;
  priceAtCall: number;
  recommendation: Recommendation;
  conviction: string | null;
  entry: number | null;
  target: number | null;
  stop: number | null;
  intrinsic: number | null;
};

/* P&L since call, signed so a correct SHORT reads positive */
export function pnlSinceCall(rec: string, priceAtCall: number, current: number): number | null {
  if (!priceAtCall || !current) return null;
  const chg = ((current - priceAtCall) / priceAtCall) * 100;
  return rec === "SHORT" ? -chg : chg;
}

const rowToMeta = (r: Record<string, unknown>): AnalysisMeta => ({
  id: r.id as number,
  ticker: r.ticker as string,
  createdAt: r.created_at as string,
  priceAtCall: r.price_at_call as number,
  recommendation: r.recommendation as Recommendation,
  conviction: r.conviction as string | null,
  entry: r.entry as number | null,
  target: r.target as number | null,
  stop: r.stop as number | null,
  intrinsic: r.intrinsic as number | null,
});

export function saveAnalysis(payload: SavedPayload): number {
  const { market, analysis } = payload;
  const res = getDb()
    .prepare(
      `INSERT INTO analyses (ticker, created_at, price_at_call, recommendation, conviction, entry, target, stop, intrinsic, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      market.ticker,
      new Date().toISOString(),
      market.currentPrice,
      analysis.recommendation || "HOLD",
      analysis.conviction ?? null,
      analysis.entryPrice ?? null,
      analysis.targetPrice ?? null,
      analysis.stopLoss ?? null,
      analysis.intrinsicValue ?? null,
      JSON.stringify(payload)
    );
  return Number(res.lastInsertRowid);
}

export function listAnalyses(ticker: string, limit = 20): AnalysisMeta[] {
  return getDb()
    .prepare(`SELECT * FROM analyses WHERE ticker = ? ORDER BY created_at DESC LIMIT ?`)
    .all(ticker.toUpperCase(), limit)
    .map((r) => rowToMeta(r as Record<string, unknown>));
}

export function getAnalysis(id: number): (AnalysisMeta & { payload: SavedPayload }) | null {
  const r = getDb().prepare(`SELECT * FROM analyses WHERE id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  if (!r) return null;
  return { ...rowToMeta(r), payload: JSON.parse(r.payload as string) as SavedPayload };
}

export function addWatch(ticker: string): void {
  getDb()
    .prepare(`INSERT OR IGNORE INTO watchlist (ticker, added_at) VALUES (?, ?)`)
    .run(ticker.toUpperCase(), new Date().toISOString());
}

export function removeWatch(ticker: string): void {
  getDb().prepare(`DELETE FROM watchlist WHERE ticker = ?`).run(ticker.toUpperCase());
}

export type WatchRow = {
  ticker: string;
  addedAt: string;
  lastCall: AnalysisMeta | null;
};

export function listWatch(): WatchRow[] {
  const rows = getDb()
    .prepare(`SELECT * FROM watchlist ORDER BY added_at ASC`)
    .all() as { ticker: string; added_at: string }[];
  const latest = getDb().prepare(
    `SELECT * FROM analyses WHERE ticker = ? ORDER BY created_at DESC LIMIT 1`
  );
  return rows.map((w) => {
    const r = latest.get(w.ticker) as Record<string, unknown> | undefined;
    return { ticker: w.ticker, addedAt: w.added_at, lastCall: r ? rowToMeta(r) : null };
  });
}
