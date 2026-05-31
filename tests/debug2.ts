import { createInitialState, initConcentrations, stepSim } from '../src/simulation/engine';

const params = {
  currentDensity: 5,
  acceleratorConcentration: 0.001,
  suppressorConcentration: 0,
  diffusionCoefficient: 6e-6,
  viaDiameter: 20,
  viaDepth: 60,
  temperature: 298,
};

const state = createInitialState();
initConcentrations(state, params);

console.log('=== 详细沉积调试:');
for (let step = 0; step < 30; step++) {
  const before = state.copper.reduce((a, b) => a + b, 0);
  stepSim(state, params, 0.05);
  const after = state.copper.reduce((a, b) => a + b, 0);
  const delta = after - before;
  if (step % 5 === 0) {
    console.log(`Step ${step + 1}: 沉积 ${delta} 单元, 填充 ${state.fillPercent.toFixed(2)}%, 速率 ${state.avgDepositRate.toFixed(1)}, 空洞 ${state.hasVoid}`);
    console.log(`  铜前15行:`, Array.from({ length: 15 }, (_, y) => state.copper.slice(y * 80, y * 80 + 15).reduce((a, b) => a + b, 0)));
  }
}
