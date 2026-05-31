import { getPool } from '../db_postgres.js';
import type { SnapshotRecord, FillMetrics } from '../../shared/types.js';

function rowToSnapshot(row: any): SnapshotRecord {
  let metrics: FillMetrics | null = null;
  try {
    const parsed = row.metrics_json;
    if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
      metrics = parsed as FillMetrics;
    }
  } catch { /* ignore */ }
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    createdAt: row.created_at instanceof Date
      ? row.created_at.toISOString()
      : String(row.created_at),
    params: row.params_json,
    fillPercent: row.fill_percent,
    hasVoid: !!row.has_void,
    voidPercent: row.void_percent ?? 0,
    voidVolume: row.void_volume ?? 0,
    crossSection: row.cross_section_json,
    metrics,
  };
}

export const snapshotRepository = {
  async listByUserId(userId: number, limit: number = 100): Promise<SnapshotRecord[]> {
    const pool = await getPool();
    const result = await pool.query(
      `SELECT id, user_id, name, params_json, fill_percent, has_void, void_percent,
              void_volume, cross_section_json, metrics_json, created_at
       FROM snapshots 
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return result.rows.map(rowToSnapshot);
  },

  async getByIdAndUserId(id: number, userId: number): Promise<SnapshotRecord | null> {
    const pool = await getPool();
    const result = await pool.query(
      `SELECT id, user_id, name, params_json, fill_percent, has_void, void_percent,
              void_volume, cross_section_json, metrics_json, created_at
       FROM snapshots 
       WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    if (result.rows.length === 0) return null;
    return rowToSnapshot(result.rows[0]);
  },

  async get(id: number): Promise<SnapshotRecord | null> {
    const pool = await getPool();
    const result = await pool.query(
      `SELECT id, user_id, name, params_json, fill_percent, has_void, void_percent,
              void_volume, cross_section_json, metrics_json, created_at
       FROM snapshots 
       WHERE id = $1`,
      [id]
    );
    if (result.rows.length === 0) return null;
    return rowToSnapshot(result.rows[0]);
  },

  async getByTimeRange(
    userId: number,
    startTime: Date,
    endTime: Date,
    limit: number = 1000
  ): Promise<SnapshotRecord[]> {
    const pool = await getPool();
    const result = await pool.query(
      `SELECT id, user_id, name, params_json, fill_percent, has_void, void_percent,
              void_volume, cross_section_json, metrics_json, created_at
       FROM snapshots 
       WHERE user_id = $1
         AND created_at >= $2
         AND created_at <= $3
       ORDER BY created_at DESC
       LIMIT $4`,
      [userId, startTime, endTime, limit]
    );
    return result.rows.map(rowToSnapshot);
  },

  async create(snap: Omit<SnapshotRecord, 'id'>): Promise<SnapshotRecord> {
    const pool = await getPool();
    const createdAt: Date = (() => {
      if (snap.createdAt && snap.createdAt !== null && snap.createdAt !== undefined) {
        if (typeof snap.createdAt === 'object' && 'toISOString' in (snap.createdAt as any)) {
          return snap.createdAt as Date;
        }
        return new Date(snap.createdAt as string);
      }
      return new Date();
    })();

    const result = await pool.query(
      `INSERT INTO snapshots (
        user_id, name, params_json, fill_percent, has_void, void_percent,
        void_volume, cross_section_json, metrics_json, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        snap.userId,
        snap.name,
        JSON.stringify(snap.params),
        snap.fillPercent,
        snap.hasVoid,
        snap.voidPercent ?? 0,
        snap.voidVolume ?? 0,
        JSON.stringify(snap.crossSection),
        JSON.stringify(snap.metrics ?? {}),
        createdAt,
      ]
    );

    return {
      ...snap,
      id: result.rows[0].id,
      createdAt: createdAt.toISOString(),
    };
  },

  async remove(id: number, userId: number): Promise<boolean> {
    const pool = await getPool();
    const result = await pool.query(
      'DELETE FROM snapshots WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );
    return result.rows.length > 0;
  },

  async countByUserId(userId: number): Promise<number> {
    const pool = await getPool();
    const result = await pool.query(
      'SELECT COUNT(*) as count FROM snapshots WHERE user_id = $1',
      [userId]
    );
    return parseInt(result.rows[0].count, 10);
  },
};
