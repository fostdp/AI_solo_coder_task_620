import type { PlatingParams } from '../../shared/types';

export const DEFAULT_PARAMS: PlatingParams = {
  currentDensity: 15,
  acceleratorConcentration: 0.001,
  suppressorConcentration: 0.005,
  diffusionCoefficient: 6e-6,
  viaDiameter: 20,
  viaDepth: 60,
  temperature: 298,
};

export const PARAM_RANGES: Record<keyof PlatingParams, { min: number; max: number; step: number; unit: string; label: string }> = {
  currentDensity: { min: 1, max: 50, step: 0.5, unit: 'mA/cm²', label: '电流密度 J' },
  acceleratorConcentration: { min: 0, max: 0.01, step: 0.0005, unit: 'mol/L', label: '加速剂 C_acc' },
  suppressorConcentration: { min: 0, max: 0.02, step: 0.0005, unit: 'mol/L', label: '抑制剂 C_sup' },
  diffusionCoefficient: { min: 1e-6, max: 2e-5, step: 5e-7, unit: 'cm²/s', label: '扩散系数 D' },
  viaDiameter: { min: 5, max: 50, step: 1, unit: 'μm', label: 'TSV 直径' },
  viaDepth: { min: 20, max: 120, step: 5, unit: 'μm', label: 'TSV 深度' },
  temperature: { min: 273, max: 340, step: 1, unit: 'K', label: '温度' },
};

export const GRID_W = 80;
export const GRID_H = 200;
