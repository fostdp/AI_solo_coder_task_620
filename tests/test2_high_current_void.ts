import { TestRunner, APerDm2ToMaPerCm2 } from './shared';
import { createInitialState, initConcentrations, stepSim } from '../src/simulation/engine';
import type { PlatingParams } from '../shared/types';

function createBaseParams(currentDensity: number): PlatingParams {
  return {
    currentDensity,
    acceleratorConcentration: 0.0005,
    suppressorConcentration: 0.001,
    diffusionCoefficient: 3e-6,
    viaDiameter: 16,
    viaDepth: 90,
    temperature: 298,
  };
}

interface SimResult {
  hasVoid: boolean;
  fillPercent: number;
  voidPercent: number;
  bottomFillRatio: number;
  mouthFillRatio: number;
  avgRate: number;
}

function runSimulation(currentDensity: number, maxSteps = 100): SimResult {
  const params = createBaseParams(currentDensity);
  const state = createInitialState();
  initConcentrations(state, params);
  let totalRate = 0;
  let steps = 0;
  for (let i = 0; i < maxSteps; i++) {
    stepSim(state, params, 0.05);
    totalRate += state.avgDepositRate;
    steps++;
    if (state.done) break;
  }
  return {
    hasVoid: state.hasVoid,
    fillPercent: state.fillPercent,
    voidPercent: state.voidPercent,
    bottomFillRatio: state.metrics?.bottomFillRatio ?? 0,
    mouthFillRatio: state.metrics?.mouthFillRatio ?? 0,
    avgRate: totalRate / steps,
  };
}

async function main() {
  const runner = new TestRunner('测试2：高电流密度下空洞形成验证');

  const currentDensitiesADm2 = [1, 2, 3, 5, 8];
  const currentDensitiesMaCm2 = currentDensitiesADm2.map(APerDm2ToMaPerCm2);

  console.log('电流密度测试数据 (100 步):');
  const results = currentDensitiesMaCm2.map((j, idx) => {
    const r = runSimulation(j);
    console.log(
      `  ${currentDensitiesADm2[idx]} A/dm² (${j} mA/cm²): ` +
        `空洞=${r.hasVoid ? '是' : '否'} ` +
        `空洞占比=${r.voidPercent.toFixed(2)}% ` +
        `填充率=${r.fillPercent.toFixed(1)}% ` +
        `孔底填充=${(r.bottomFillRatio * 100).toFixed(0)}% ` +
        `孔口填充=${(r.mouthFillRatio * 100).toFixed(0)}% ` +
        `速率=${r.avgRate.toFixed(1)} cells/s`,
    );
    return r;
  });

  const lowCurrentVoid = results.slice(0, 2).some((r) => r.hasVoid);
  runner.assertFalse(
    '低电流密度(1-2 A/dm²)不应出现空洞',
    lowCurrentVoid,
    '电流密度 ≤ 2 A/dm² 时，传质充足，不应形成空洞',
    { actual: results.slice(0, 2).map((r) => r.hasVoid) },
  );

  const highCurrentResults = results.slice(2);
  const mouthFasterThanBottom = highCurrentResults.some(
    (r) => r.mouthFillRatio > 0.8 && r.bottomFillRatio < 0.6,
  );
  runner.assertTrue(
    '高电流密度(3-8 A/dm²)下孔口填充显著快于孔底',
    mouthFasterThanBottom,
    '电流密度 ≥ 3 A/dm² 时，Cu²+ 传质受限，孔口填充应显著快于孔底（空洞形成的必要条件）',
    {
      actual: highCurrentResults.map((r, i) => ({
        j: currentDensitiesADm2[i + 2],
        mouth: `${(r.mouthFillRatio * 100).toFixed(0)}%`,
        bottom: `${(r.bottomFillRatio * 100).toFixed(0)}%`,
        diff: `${((r.mouthFillRatio - r.bottomFillRatio) * 100).toFixed(0)}%`,
      })),
    },
  );

  const highestCurrentResult = results[results.length - 1];
  runner.assertTrue(
    '最高电流密度(8 A/dm²)下孔口-孔底填充差 > 20%',
    highestCurrentResult.mouthFillRatio - highestCurrentResult.bottomFillRatio > 0.2,
    '8 A/dm² 下传质限制最严重，孔口与孔底的填充差异应 > 20%',
    {
      actual: `孔口 ${(highestCurrentResult.mouthFillRatio * 100).toFixed(0)}% - 孔底 ${(highestCurrentResult.bottomFillRatio * 100).toFixed(0)}% = ${((highestCurrentResult.mouthFillRatio - highestCurrentResult.bottomFillRatio) * 100).toFixed(0)}%`,
    },
  );

  const highCurrentMouthFill = results.filter((_, i) => i >= 2).map((r) => r.mouthFillRatio);
  const highCurrentBottomFill = results.filter((_, i) => i >= 2).map((r) => r.bottomFillRatio);
  const mouthLead = highCurrentMouthFill.every((mf, i) => mf >= highCurrentBottomFill[i] - 0.05);
  runner.assertTrue(
    '高电流下孔口填充速度 >= 孔底填充速度',
    mouthLead,
    '传质限制下，孔口 Cu²+ 供应更充足，填充速度不应慢于孔底',
    {
      actual: highCurrentMouthFill.map((mf, i) =>
        `J=${currentDensitiesADm2[i + 2]}A/dm²: 口=${(mf * 100).toFixed(0)}%, 底=${(highCurrentBottomFill[i] * 100).toFixed(0)}%`,
      ),
    },
  );

  const lowCurrent = results[0];
  const highCurrent = results[results.length - 1];
  runner.assert(
    '高电流密度下沉积速率 > 低电流密度',
    highCurrent.avgRate > lowCurrent.avgRate,
    '电流密度升高，动力学速率应整体上升（尽管传质限制）',
    { actual: `${lowCurrent.avgRate.toFixed(1)} → ${highCurrent.avgRate.toFixed(1)} cells/s`, expected: '递增' },
  );

  const gapIncreasesWithCurrent = (() => {
    const gaps = results.map((r) => r.mouthFillRatio - r.bottomFillRatio);
    return gaps[gaps.length - 1] >= gaps[0];
  })();
  runner.assertTrue(
    '电流密度升高，孔口-孔底填充差异增大',
    gapIncreasesWithCurrent,
    '电流越高，传质限制越明显，孔口与孔底的填充差异应越大',
    {
      actual: results.map((r, i) => `J=${currentDensitiesADm2[i]}: ${((r.mouthFillRatio - r.bottomFillRatio) * 100).toFixed(0)}%`),
    },
  );

  console.log(runner.summary());
  process.exit(runner.allPassed() ? 0 : 1);
}

main().catch((e) => {
  console.error('测试运行出错:', e);
  process.exit(1);
});
