import { TestRunner } from './shared';
import type { SnapshotRecord, FillMetrics } from '../shared/types';
import { snapshotRepository } from '../api/repositories/snapshotRepository';
import { getDb, persist } from '../api/db';
import fs from 'fs';
import path from 'path';

const TEST_DB_FILE = path.resolve(process.cwd(), 'data', 'test_plating.db');

async function setupTestDb() {
  if (fs.existsSync(TEST_DB_FILE)) {
    fs.unlinkSync(TEST_DB_FILE);
  }
  const db = await getDb();
  db.run('DELETE FROM snapshots');
  persist(db);
}

function createTestMetrics(): FillMetrics {
  return {
    totalViaCells: 15000,
    filledCells: 9000,
    voidCells: 450,
    voidPercent: 3.0,
    bottomFillRatio: 0.45,
    mouthFillRatio: 0.85,
    avgDepositRate: 12.5,
    maxDepositRate: 18.3,
    depositionEfficiency: 0.72,
    thruSiliconResistance: 1.389,
  };
}

function createTestSnapshot(hasVoid: boolean, override?: Partial<SnapshotRecord>): Omit<SnapshotRecord, 'id'> {
  const metrics = createTestMetrics();
  return {
    name: `测试快照 ${Date.now()}`,
    createdAt: new Date().toISOString(),
    params: {
      currentDensity: 15,
      acceleratorConcentration: 0.001,
      suppressorConcentration: 0.005,
      diffusionCoefficient: 6e-6,
      viaDiameter: 20,
      viaDepth: 60,
      temperature: 298,
    },
    fillPercent: 60.0,
    hasVoid,
    voidPercent: hasVoid ? metrics.voidPercent : 0,
    crossSection: new Array(16000).fill(0).map((_, i) => (i % 3 === 0 ? 1 : 0)),
    metrics: hasVoid ? metrics : null,
    ...override,
  };
}

async function main() {
  const runner = new TestRunner('测试3：后端快照数据包含空洞体积数值验证');

  await setupTestDb();

  const snapWithVoid = createTestSnapshot(true);
  const created = await snapshotRepository.create(snapWithVoid);

  runner.assertObjectHasKey(
    '创建的快照包含 id',
    created,
    'id',
    '数据库返回的快照对象必须包含 id 字段',
  );

  runner.assertGreaterThan(
    '创建的快照 id > 0',
    created.id,
    0,
    '新创建的快照 id 应为正整数',
    { actual: created.id },
  );

  runner.assertObjectHasKey(
    '快照包含 voidPercent 字段',
    created,
    'voidPercent',
    '快照对象必须包含 voidPercent 字段',
    { actual: Object.keys(created) },
  );

  runner.assertCloseTo(
    'voidPercent 数值正确保存',
    created.voidPercent ?? -1,
    snapWithVoid.voidPercent,
    0.01,
    '保存的 voidPercent 数值应与写入值一致',
    { actual: created.voidPercent, expected: snapWithVoid.voidPercent },
  );

  runner.assertObjectHasKey(
    '快照包含 metrics 字段',
    created,
    'metrics',
    '快照对象必须包含 metrics 字段（定量填充质量数据）',
    { actual: Object.keys(created) },
  );

  runner.assert(
    'metrics 不为 null 且为对象',
    created.metrics != null && typeof created.metrics === 'object',
    'metrics 字段应包含完整的填充质量指标对象',
    { actual: created.metrics, expected: 'FillMetrics object' },
  );

  const m = created.metrics as FillMetrics;
  const requiredKeys: (keyof FillMetrics)[] = [
    'totalViaCells', 'filledCells', 'voidCells', 'voidPercent',
    'bottomFillRatio', 'mouthFillRatio', 'avgDepositRate',
    'maxDepositRate', 'depositionEfficiency', 'thruSiliconResistance',
  ];
  for (const key of requiredKeys) {
    runner.assertObjectHasKey(
      `metrics 包含 ${key}`,
      m,
      key,
      `metrics 对象必须包含 ${key} 字段（定量指标）`,
    );
  }

  runner.assertCloseTo(
    'metrics.voidPercent 与外层一致',
    m.voidPercent,
    snapWithVoid.voidPercent,
    0.01,
    'metrics 内部的 voidPercent 应与外层字段一致',
    { actual: m.voidPercent, expected: snapWithVoid.voidPercent },
  );

  runner.assertCloseTo(
    'metrics.voidCells 数值正确',
    m.voidCells,
    snapWithVoid.metrics!.voidCells,
    1,
    '空洞单元数应正确保存',
    { actual: m.voidCells, expected: snapWithVoid.metrics!.voidCells },
  );

  runner.assertCloseTo(
    'metrics.depositionEfficiency 数值正确',
    m.depositionEfficiency,
    snapWithVoid.metrics!.depositionEfficiency,
    0.01,
    '沉积效率应正确保存（用于质量评估）',
    { actual: m.depositionEfficiency, expected: snapWithVoid.metrics!.depositionEfficiency },
  );

  const readBack = await snapshotRepository.get(created.id);
  runner.assert(
    'GET /api/snapshots/:id 返回的快照包含 voidPercent',
    readBack != null && 'voidPercent' in readBack,
    '读取接口返回的快照必须包含 voidPercent',
    { actual: readBack ? Object.keys(readBack) : null },
  );

  runner.assert(
    'GET /api/snapshots/:id 返回的快照包含 metrics',
    readBack != null && 'metrics' in readBack && readBack.metrics != null,
    '读取接口返回的快照必须包含完整的 metrics 定量数据',
    { actual: readBack?.metrics },
  );

  const list = await snapshotRepository.list();
  runner.assertGreaterThan(
    'GET /api/snapshots 返回至少一条记录',
    list.length,
    0,
    '列表接口应返回刚才创建的快照',
    { actual: list.length },
  );

  const firstInList = list[0];
  runner.assertObjectHasKey(
    '列表接口返回的快照包含 voidPercent',
    firstInList,
    'voidPercent',
    '列表接口返回的每条快照都必须包含 voidPercent',
  );

  runner.assert(
    '列表接口返回的快照包含 metrics 且非空',
    firstInList.metrics != null && typeof firstInList.metrics === 'object',
    '列表接口返回的每条快照都必须包含 metrics 定量数据',
    { actual: firstInList.metrics },
  );

  const snapNoVoid = createTestSnapshot(false, { voidPercent: 0, metrics: null });
  const createdNoVoid = await snapshotRepository.create(snapNoVoid);
  const readNoVoid = await snapshotRepository.get(createdNoVoid.id);

  runner.assert(
    '无空洞时 metrics 可保存为 null',
    readNoVoid != null && (readNoVoid.metrics == null || Object.keys(readNoVoid.metrics).length === 0),
    '无空洞的快照允许 metrics 为空对象或 null',
    { actual: readNoVoid?.metrics },
  );

  runner.assertCloseTo(
    '无空洞时 voidPercent 为 0',
    readNoVoid?.voidPercent ?? -1,
    0,
    0.001,
    '无空洞的快照 voidPercent 应为 0',
    { actual: readNoVoid?.voidPercent },
  );

  await snapshotRepository.remove(created.id);
  await snapshotRepository.remove(createdNoVoid.id);
  const listAfterDelete = await snapshotRepository.list();
  runner.assert(
    'DELETE /api/snapshots/:id 能正确删除',
    listAfterDelete.length === 0,
    '删除后列表应为空',
    { actual: listAfterDelete.length },
  );

  console.log(runner.summary());
  process.exit(runner.allPassed() ? 0 : 1);
}

main().catch((e) => {
  console.error('测试运行出错:', e);
  process.exit(1);
});
