import { TestRunner, ppmToMolL } from './shared';
import { createInitialState, initConcentrations, stepSim } from '../src/simulation/engine';
import type { PlatingParams } from '../shared/types';

function createBaseParams(suppressor: number): PlatingParams {
  return {
    currentDensity: 10,
    acceleratorConcentration: 0.001,
    suppressorConcentration: suppressor,
    diffusionCoefficient: 4e-6,
    viaDiameter: 20,
    viaDepth: 60,
    temperature: 298,
  };
}

function runSimulation(suppressor: number, steps = 250): {
  finalFill: number;
  avgRate: number;
  timeTo30Percent: number;
  midFillRates: number[];
  hasVoid: boolean;
  voidPercent: number;
  avgRateFirst200: number;
} {
  const params = createBaseParams(suppressor);
  const state = createInitialState();
  initConcentrations(state, params);
  let totalDeposited = 0;
  let depositedFirst200 = 0;
  let timeTo30Percent = Infinity;
  const midFillRates: number[] = [];
  for (let i = 0; i < steps; i++) {
    const before = state.copper.reduce((a, b) => a + b, 0);
    stepSim(state, params, 0.05);
    const after = state.copper.reduce((a, b) => a + b, 0);
    const delta = after - before;
    totalDeposited += delta;
    if (i < 200) depositedFirst200 += delta;
    if (state.fillPercent >= 30 && timeTo30Percent === Infinity) {
      timeTo30Percent = i * 0.05;
    }
    if (state.fillPercent >= 20 && state.fillPercent <= 50) {
      midFillRates.push(delta);
    }
    if (state.done) break;
  }
  const avgRate = totalDeposited / (steps * 0.05);
  const avgRateFirst200 = depositedFirst200 / (200 * 0.05);
  return {
    finalFill: state.fillPercent,
    avgRate,
    timeTo30Percent,
    midFillRates: midFillRates.length ? midFillRates : [0],
    hasVoid: state.hasVoid,
    voidPercent: state.voidPercent,
    avgRateFirst200,
  };
}

async function main() {
  const runner = new TestRunner('测试1：抑制剂浓度变化对填充速率的影响');

  const ppmLevels = [0, 25, 50, 75, 100];
  const molLLevels = ppmLevels.map((ppm) => ppmToMolL(ppm));
  const results = molLLevels.map((c) => runSimulation(c, 250));

  console.log('抑制剂浓度测试数据 (250 步):');
  for (let i = 0; i < ppmLevels.length; i++) {
    const r = results[i];
    const avgMidRate = r.midFillRates.reduce((a, b) => a + b, 0) / Math.max(1, r.midFillRates.length) / 0.05;
    console.log(
      `  ${ppmLevels[i]} ppm (${molLLevels[i].toExponential(2)} mol/L): ` +
        `填充率 = ${r.finalFill.toFixed(1)}%, ` +
        `30%填充耗时 = ${r.timeTo30Percent === Infinity ? '未达到' : r.timeTo30Percent.toFixed(1) + 's'}, ` +
        `前200步速率 = ${r.avgRateFirst200.toFixed(1)} cells/s, ` +
        `中期平均速率 = ${avgMidRate.toFixed(1)} cells/s, ` +
        `空洞 = ${r.hasVoid ? '是' : '否'} (${r.voidPercent.toFixed(2)}%)`,
    );
  }

  runner.assert(
    '0 ppm 填充率 > 100 ppm 填充率',
    results[0].finalFill > results[4].finalFill,
    '无抑制剂时最终填充率应高于最高抑制剂浓度',
    { actual: `${results[0].finalFill.toFixed(1)}% vs ${results[4].finalFill.toFixed(1)}%` },
  );

  runner.assert(
    '0 ppm 达到 30% 时间 <= 100 ppm 时间',
    results[0].timeTo30Percent <= results[4].timeTo30Percent,
    '无抑制剂时达到 30% 填充的时间应更短或相等',
    { actual: `${results[0].timeTo30Percent.toFixed(1)}s vs ${results[4].timeTo30Percent.toFixed(1)}s` },
  );

  const avgMidRates = results.map((r) =>
    r.midFillRates.reduce((a, b) => a + b, 0) / Math.max(1, r.midFillRates.length) / 0.05,
  );
  runner.assertGreaterThan(
    '0 ppm 中期速率 > 100 ppm 中期速率',
    avgMidRates[0],
    avgMidRates[4],
    '在 20%-50% 填充区间，无抑制剂的沉积速率应更高',
    { actual: `${avgMidRates[0].toFixed(1)} vs ${avgMidRates[4].toFixed(1)}` },
  );

  const midRateRatio = avgMidRates[0] / Math.max(0.1, avgMidRates[4]);
  runner.assertGreaterThan(
    '中期速率比 (0 ppm / 100 ppm) > 1.05',
    midRateRatio,
    1.05,
    '无抑制剂与最高抑制剂浓度的中期速率比应 > 1.05',
    { actual: `${midRateRatio.toFixed(2)}x` },
  );

  const first200Ratio = results[0].avgRateFirst200 / Math.max(0.1, results[4].avgRateFirst200);
  runner.assertGreaterThan(
    '前200步速率比 (0 ppm / 100 ppm) >= 1.0',
    first200Ratio,
    1.0,
    '无抑制剂的前200步沉积速率不应低于最高抑制剂浓度',
    { actual: `${first200Ratio.toFixed(2)}x` },
  );

  runner.assertGreaterThan(
    '0 ppm 最终填充率 > 30%',
    results[0].finalFill,
    30,
    '基准填充率应足够高（> 30%）以观察差异',
    { actual: `${results[0].finalFill.toFixed(1)}%` },
  );

  runner.assert(
    '抑制剂浓度最高组填充率 < 100%',
    results[4].finalFill < 100,
    '最高抑制剂浓度不应在 250 步内完成填充',
    { actual: `${results[4].finalFill.toFixed(1)}%` },
  );

  const rateMonotonic =
    avgMidRates[0] >= avgMidRates[1] &&
    avgMidRates[1] >= avgMidRates[2] &&
    avgMidRates[2] >= avgMidRates[3] &&
    avgMidRates[3] >= avgMidRates[4];
  runner.assert(
    '中期速率随抑制剂浓度单调非递增',
    rateMonotonic,
    '随着抑制剂浓度增加，中期沉积速率应单调不增',
    { actual: avgMidRates.map((r) => r.toFixed(1)).join(' → ') },
  );

  const fillMonotonic =
    results[0].finalFill >= results[1].finalFill &&
    results[1].finalFill >= results[2].finalFill &&
    results[2].finalFill >= results[3].finalFill &&
    results[3].finalFill >= results[4].finalFill;
  runner.assert(
    '最终填充率随抑制剂浓度单调非递增',
    fillMonotonic,
    '随着抑制剂浓度增加，最终填充率应单调不增',
    { actual: results.map((r) => r.finalFill.toFixed(1) + '%').join(' → ') },
  );

  const thetaAt100ppm = molLLevels[4] / (molLLevels[4] + 8e-5);
  runner.assertGreaterThan(
    'Langmuir 覆盖度在 100 ppm 时 > 0.4',
    thetaAt100ppm,
    0.4,
    '100 ppm 抑制剂应能达到 > 40% 的表面覆盖度（参数校准）',
    { actual: `${(thetaAt100ppm * 100).toFixed(1)}%` },
  );

  console.log(runner.summary());
  process.exit(runner.allPassed() ? 0 : 1);
}

main().catch((e) => {
  console.error('测试运行出错:', e);
  process.exit(1);
});
