import initSqlJs, { type Database } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_DIR = path.resolve(__dirname, '..', 'data');
const DB_FILE = path.join(DB_DIR, 'plating.db');

let db: Database | null = null;

export async function getDb(): Promise<Database> {
  if (db) return db;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const SQL = await initSqlJs();
  let buffer: Buffer | null = null;
  if (fs.existsSync(DB_FILE)) {
    buffer = fs.readFileSync(DB_FILE);
  }
  db = new SQL.Database(buffer ?? undefined);
  if (!buffer) {
    db.run(`
      CREATE TABLE IF NOT EXISTS snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        params_json TEXT NOT NULL,
        fill_percent REAL NOT NULL,
        has_void INTEGER NOT NULL DEFAULT 0,
        void_percent REAL NOT NULL DEFAULT 0,
        cross_section_json TEXT NOT NULL,
        metrics_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );
    `);
    db.run(`CREATE INDEX IF NOT EXISTS idx_snapshots_created ON snapshots(created_at DESC);`);
    persist(db);
  } else {
    try {
      db.exec(`SELECT void_percent FROM snapshots LIMIT 0`);
    } catch (_e) {
      try {
        db.run(`ALTER TABLE snapshots ADD COLUMN void_percent REAL NOT NULL DEFAULT 0`);
        persist(db);
      } catch (_e2) { /* column may already exist */ }
    }
    try {
      db.exec(`SELECT metrics_json FROM snapshots LIMIT 0`);
    } catch (_e) {
      try {
        db.run(`ALTER TABLE snapshots ADD COLUMN metrics_json TEXT NOT NULL DEFAULT '{}'`);
        persist(db);
      } catch (_e2) { /* column may already exist */ }
    }
  }
  return db;
}

export function persist(instance?: Database): void {
  const target = instance ?? db;
  if (!target) return;
  const data = target.export();
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}
