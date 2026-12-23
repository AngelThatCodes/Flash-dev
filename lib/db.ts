import type { Analysis, MarketData, Recommendation } from "./types";

/* Server-side only. Storage behind one async contract, two drivers:
   - local dev: better-sqlite3 file in ./data (git-ignored)
   - production (Vercel): Neon Postgres, selected when DATABASE_URL is set
   Callers never know which driver is live. */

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

export type WatchRow = {
  ticker: string;
  addedAt: string;
  lastCall: AnalysisMeta | null;
};

/* P&L since call, signed so a correct SHORT reads positive */
export function pnlSinceCall(rec: string, priceAtCall: number, current: number): number | null {
  if (!priceAtCall || !current) return null;
  const chg = ((current - priceAtCall) / priceAtCall) * 100;
  return rec === "SHORT" ? -chg : chg;
}

const rowToMeta = (r: Record<string, unknown>): AnalysisMeta => ({
  id: Number(r.id),
  ticker: r.ticker as string,
  createdAt: r.created_at as string,
  priceAtCall: Number(r.price_at_call),
  recommendation: r.recommendation as Recommendation,
  conviction: (r.conviction as string) ?? null,
  entry: r.entry === null ? null : Number(r.entry),
  target: r.target === null ? null : Number(r.target),
  stop: r.stop === null ? null : Number(r.stop),
  intrinsic: r.intrinsic === null ? null : Number(r.intrinsic),
});

type Driver = {
  saveAnalysis(p: SavedPayload): Promise<number>;
  listAnalyses(ticker: string, limit: number): Promise<AnalysisMeta[]>;
  getAnalysis(id: number): Promise<(AnalysisMeta & { payload: SavedPayload }) | null>;
  addWatch(ticker: string): Promise<void>;
  removeWatch(ticker: string): Promise<void>;
  listWatch(): Promise<WatchRow[]>;
  addEarningsDates(ticker: string, dates: string[]): Promise<void>;
  listEarningsDates(ticker: string): Promise<string[]>;
};

/* ---------- SQLite driver (local dev) ---------- */

function sqliteDriver(): Driver {
  // static import would drag the native module into serverless bundles;
  // local dev only, so resolve it at runtime
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Database = require("better-sqlite3") as typeof import("better-sqlite3");
  const path = require("path") as typeof import("path");
  const fs = require("fs") as typeof import("fs");

  const g = globalThis as { __flashDb?: import("better-sqlite3").Database };
  if (!g.__flashDb) {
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
      CREATE TABLE IF NOT EXISTS earnings_dates (
        ticker TEXT NOT NULL,
        date TEXT NOT NULL,
        PRIMARY KEY (ticker, date)
      );
    `);
    g.__flashDb = db;
  }
  const db = g.__flashDb;

  return {
    async saveAnalysis({ market, analysis }) {
      const res = db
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
          JSON.stringify({ market, analysis })
        );
      return Number(res.lastInsertRowid);
    },
    async listAnalyses(ticker, limit) {
      return db
        .prepare(`SELECT * FROM analyses WHERE ticker = ? ORDER BY created_at DESC LIMIT ?`)
        .all(ticker.toUpperCase(), limit)
        .map((r) => rowToMeta(r as Record<string, unknown>));
    },
    async getAnalysis(id) {
      const r = db.prepare(`SELECT * FROM analyses WHERE id = ?`).get(id) as
        | Record<string, unknown>
        | undefined;
      if (!r) return null;
      return { ...rowToMeta(r), payload: JSON.parse(r.payload as string) as SavedPayload };
    },
    async addWatch(ticker) {
      db.prepare(`INSERT OR IGNORE INTO watchlist (ticker, added_at) VALUES (?, ?)`).run(
        ticker.toUpperCase(),
        new Date().toISOString()
      );
    },
    async removeWatch(ticker) {
      db.prepare(`DELETE FROM watchlist WHERE ticker = ?`).run(ticker.toUpperCase());
    },
    async listWatch() {
      const rows = db.prepare(`SELECT * FROM watchlist ORDER BY added_at ASC`).all() as {
        ticker: string;
        added_at: string;
      }[];
      const latest = db.prepare(
        `SELECT * FROM analyses WHERE ticker = ? ORDER BY created_at DESC LIMIT 1`
      );
      return rows.map((w) => {
        const r = latest.get(w.ticker) as Record<string, unknown> | undefined;
        return { ticker: w.ticker, addedAt: w.added_at, lastCall: r ? rowToMeta(r) : null };
      });
    },
    async addEarningsDates(ticker, dates) {
      const ins = db.prepare(`INSERT OR IGNORE INTO earnings_dates (ticker, date) VALUES (?, ?)`);
      for (const d of dates) ins.run(ticker.toUpperCase(), d);
    },
    async listEarningsDates(ticker) {
      return (
        db
          .prepare(`SELECT date FROM earnings_dates WHERE ticker = ? ORDER BY date ASC`)
          .all(ticker.toUpperCase()) as { date: string }[]
      ).map((r) => r.date);
    },
  };
}

/* ---------- Neon Postgres driver (Vercel production) ---------- */

function neonDriver(url: string): Driver {
  const { neon } = require("@neondatabase/serverless") as typeof import("@neondatabase/serverless");
  const sql = neon(url);

  const g = globalThis as { __flashPgReady?: Promise<void> };
  const ready = () => {
    if (!g.__flashPgReady) {
      g.__flashPgReady = (async () => {
        await sql`
          CREATE TABLE IF NOT EXISTS analyses (
            id SERIAL PRIMARY KEY,
            ticker TEXT NOT NULL,
            created_at TEXT NOT NULL,
            price_at_call DOUBLE PRECISION NOT NULL,
            recommendation TEXT NOT NULL,
            conviction TEXT,
            entry DOUBLE PRECISION,
            target DOUBLE PRECISION,
            stop DOUBLE PRECISION,
            intrinsic DOUBLE PRECISION,
            payload TEXT NOT NULL
          )`;
        await sql`CREATE INDEX IF NOT EXISTS idx_analyses_ticker ON analyses (ticker, created_at DESC)`;
        await sql`
          CREATE TABLE IF NOT EXISTS watchlist (
            ticker TEXT PRIMARY KEY,
            added_at TEXT NOT NULL
          )`;
        await sql`
          CREATE TABLE IF NOT EXISTS earnings_dates (
            ticker TEXT NOT NULL,
            date TEXT NOT NULL,
            PRIMARY KEY (ticker, date)
          )`;
      })();
    }
    return g.__flashPgReady;
  };

  return {
    async saveAnalysis({ market, analysis }) {
      await ready();
      const rows = await sql`
        INSERT INTO analyses (ticker, created_at, price_at_call, recommendation, conviction, entry, target, stop, intrinsic, payload)
        VALUES (${market.ticker}, ${new Date().toISOString()}, ${market.currentPrice},
                ${analysis.recommendation || "HOLD"}, ${analysis.conviction ?? null},
                ${analysis.entryPrice ?? null}, ${analysis.targetPrice ?? null},
                ${analysis.stopLoss ?? null}, ${analysis.intrinsicValue ?? null},
                ${JSON.stringify({ market, analysis })})
        RETURNING id`;
      return Number(rows[0].id);
    },
    async listAnalyses(ticker, limit) {
      await ready();
      const rows = await sql`
        SELECT * FROM analyses WHERE ticker = ${ticker.toUpperCase()}
        ORDER BY created_at DESC LIMIT ${limit}`;
      return rows.map((r) => rowToMeta(r as Record<string, unknown>));
    },
    async getAnalysis(id) {
      await ready();
      const rows = await sql`SELECT * FROM analyses WHERE id = ${id}`;
      if (!rows.length) return null;
      const r = rows[0] as Record<string, unknown>;
      return { ...rowToMeta(r), payload: JSON.parse(r.payload as string) as SavedPayload };
    },
    async addWatch(ticker) {
      await ready();
      await sql`
        INSERT INTO watchlist (ticker, added_at)
        VALUES (${ticker.toUpperCase()}, ${new Date().toISOString()})
        ON CONFLICT (ticker) DO NOTHING`;
    },
    async removeWatch(ticker) {
      await ready();
      await sql`DELETE FROM watchlist WHERE ticker = ${ticker.toUpperCase()}`;
    },
    async listWatch() {
      await ready();
      const rows = (await sql`SELECT * FROM watchlist ORDER BY added_at ASC`) as {
        ticker: string;
        added_at: string;
      }[];
      const out: WatchRow[] = [];
      for (const w of rows) {
        const r = await sql`
          SELECT * FROM analyses WHERE ticker = ${w.ticker}
          ORDER BY created_at DESC LIMIT 1`;
        out.push({
          ticker: w.ticker,
          addedAt: w.added_at,
          lastCall: r.length ? rowToMeta(r[0] as Record<string, unknown>) : null,
        });
      }
      return out;
    },
    async addEarningsDates(ticker, dates) {
      await ready();
      for (const d of dates) {
        await sql`
          INSERT INTO earnings_dates (ticker, date)
          VALUES (${ticker.toUpperCase()}, ${d})
          ON CONFLICT (ticker, date) DO NOTHING`;
      }
    },
    async listEarningsDates(ticker) {
      await ready();
      const rows = await sql`
        SELECT date FROM earnings_dates WHERE ticker = ${ticker.toUpperCase()} ORDER BY date ASC`;
      return rows.map((r) => (r as { date: string }).date);
    },
  };
}

/* ---------- driver selection ---------- */

let driver: Driver | null = null;
function getDriver(): Driver {
  if (!driver) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    driver = url ? neonDriver(url) : sqliteDriver();
  }
  return driver;
}

export const saveAnalysis = (p: SavedPayload) => getDriver().saveAnalysis(p);
export const listAnalyses = (ticker: string, limit = 20) => getDriver().listAnalyses(ticker, limit);
export const getAnalysis = (id: number) => getDriver().getAnalysis(id);
export const addWatch = (ticker: string) => getDriver().addWatch(ticker);
export const removeWatch = (ticker: string) => getDriver().removeWatch(ticker);
export const listWatch = () => getDriver().listWatch();
export const addEarningsDates = (ticker: string, dates: string[]) =>
  getDriver().addEarningsDates(ticker, dates);
export const listEarningsDates = (ticker: string) => getDriver().listEarningsDates(ticker);
