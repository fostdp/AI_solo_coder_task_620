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

function debugSim(currentDensity: number, steps: number, label: string) {
  const params = createBaseParams(currentDensity);
  const state = createInitialState();
  initConcentrations(state, params);
  console.log(`\n=== ${label} (${currentDensity} A/dm²) ===`);
  for (let i = 0; i < steps; i++) {
    stepSim(state, params, 0.05);
    if (i % 20 === 19) {
      console.log(
        `Step ${i + 1}: fill=${state.fillPercent.toFixed(1)}% ` +
        `hasVoid=${state.hasVoid} void=${state.voidPercent.toFixed(2)}% ` +
        `bottom=${((state.metrics?.bottomFillRatio ?? 0) * 100).toFixed(0)}% ` +
        `mouth=${((state.metrics?.mouthFillRatio ?? 0) * 100).toFixed(0)}%`,
      );
    }
  }
}

debugSim(10, 200, 'Low current');
debugSim(50, 200, 'High current');
debugSim(80, 200, 'Very high current');
