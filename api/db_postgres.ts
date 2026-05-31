import pg from 'pg';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const { Pool } = pg;

let pool: pg.Pool | null = null;

const poolConfig: pg.PoolConfig = {
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || '5432'),
  user: process.env.POSTGRES_USER || 'plating',
  password: process.env.POSTGRES_PASSWORD || 'plating',
  database: process.env.POSTGRES_DB || 'plating_sim',
  max: parseInt(process.env.POSTGRES_MAX_CONNECTIONS || '20'),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
};

export async function getPool(): Promise<pg.Pool> {
  if (pool) return pool;

  pool = new Pool(poolConfig);

  pool.on('error', (err) => {
    console.error('PostgreSQL pool error:', err);
  });

  await initDatabase(pool);

  return pool;
}

async function initDatabase(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS snapshots (
        id BIGSERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        params_json JSONB NOT NULL,
        fill_percent REAL NOT NULL,
        has_void BOOLEAN NOT NULL DEFAULT FALSE,
        void_percent REAL NOT NULL DEFAULT 0,
        void_volume INTEGER NOT NULL DEFAULT 0,
        cross_section_json JSONB NOT NULL,
        metrics_json JSONB NOT NULL DEFAULT '{}'::JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_snapshots_user_id ON snapshots(user_id);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_snapshots_created_at ON snapshots USING BRIN (created_at)
      WITH (pages_per_range = 128);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_snapshots_user_created 
      ON snapshots(user_id, created_at DESC);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token VARCHAR(512) NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_sessions_token ON user_sessions(token);
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON user_sessions(expires_at);
    `);

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
