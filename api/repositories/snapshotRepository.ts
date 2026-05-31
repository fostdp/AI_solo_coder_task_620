import { getDb, persist } from '../db.js';
import type { SnapshotRecord, FillMetrics } from '../../shared/types.js';

function rowToSnapshot(row: any[]): SnapshotRecord {
  const [id, name, paramsJson, fillPercent, hasVoid, voidPercent, crossJson, metricsJson, createdAt] = row;
  let metrics: FillMetrics | null = null;
  try {
    const parsed = JSON.parse(metricsJson || '{}');
    if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
      metrics = parsed as FillMetrics;
    }
  } catch { /* ignore */ }
  return {
    id,
    name,
    createdAt,
    params: JSON.parse(paramsJson),
    fillPercent,
    hasVoid: !!hasVoid,
    voidPercent: voidPercent ?? 0,
    crossSection: JSON.parse(crossJson),
    metrics,
  };
}

export const snapshotRepository = {
  async list(): Promise<SnapshotRecord[]> {
    const db = await getDb();
    const rows = db.exec(
      `SELECT id, name, params_json, fill_percent, has_void, void_percent,
              cross_section_json, metrics_json, created_at
       FROM snapshots ORDER BY created_at DESC`,
    );
    if (!rows.length) return [];
    return rows[0].values.map(rowToSnapshot);
  },

  async get(id: number): Promise<SnapshotRecord | null> {
    const db = await getDb();
    const stmt = db.prepare(
      `SELECT id, name, params_json, fill_percent, has_void, void_percent,
              cross_section_json, metrics_json, created_at
       FROM snapshots WHERE id = ?`,
    );
    stmt.bind([id]);
    if (!stmt.step()) return null;
    const row = stmt.getAsObject() as any;
    stmt.free();
    let metrics: FillMetrics | null = null;
    try {
      const parsed = JSON.parse(row.metrics_json || '{}');
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        metrics = parsed as FillMetrics;
      }
    } catch { /* ignore */ }
    return {
      id: row.id,
      name: row.name,
      createdAt: row.created_at,
      params: JSON.parse(row.params_json),
      fillPercent: row.fill_percent,
      hasVoid: !!row.has_void,
      voidPercent: row.void_percent ?? 0,
      crossSection: JSON.parse(row.cross_section_json),
      metrics,
    };
  },

  async create(snap: Omit<SnapshotRecord, 'id'>): Promise<SnapshotRecord> {
    const db = await getDb();
    const createdAt = snap.createdAt || new Date().toISOString();
    const stmt = db.prepare(
      `INSERT INTO snapshots (name, params_json, fill_percent, has_void, void_percent,
                              cross_section_json, metrics_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    stmt.run([
      snap.name,
      JSON.stringify(snap.params),
      snap.fillPercent,
      snap.hasVoid ? 1 : 0,
      snap.voidPercent ?? 0,
      JSON.stringify(snap.crossSection),
      JSON.stringify(snap.metrics ?? {}),
      createdAt,
    ]);
    const lastId =
      db.exec('SELECT last_insert_rowid() as id')[0]?.values[0][0] as number;
    persist(db);
    return { ...snap, id: lastId, createdAt };
  },

  async remove(id: number): Promise<void> {
    const db = await getDb();
    db.run('DELETE FROM snapshots WHERE id = ?', [id]);
    persist(db);
  },
};
