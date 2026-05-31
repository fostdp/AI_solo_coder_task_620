import { createInitialState, initConcentrations, stepSim } from '../src/simulation/engine';

const params = {
  currentDensity: 15,
  acceleratorConcentration: 0.001,
  suppressorConcentration: 0,
  diffusionCoefficient: 6e-6,
  viaDiameter: 20,
  viaDepth: 60,
  temperature: 298,
};

const state = createInitialState();
initConcentrations(state, params);

console.log('=== 调试信息:');
console.log('GRID_W =', 80, 'GRID_H =', 200);
console.log('初始 copper[0..5]:', Array.from(state.copper.slice(0, 5)));
console.log('初始 progress[0..5]:', Array.from(state.depositionProgress.slice(0, 5)));

for (let step = 0; step < 20; step++) {
  stepSim(state, params, 0.05);
  if (step % 5 === 4) {
    console.log(`\nStep ${step + 1}:`);
    console.log('  fillPercent:', state.fillPercent.toFixed(2) + '%');
    console.log('  avgDepositRate:', state.avgDepositRate.toFixed(4));
    console.log('  copper[0..9]:', Array.from(state.copper.slice(0, 10)));
    console.log('  progress[0..9]:', Array.from(state.depositionProgress.slice(0, 10).map(v => v.toFixed(3))));
    console.log('  hasVoid:', state.hasVoid);
  }
}
