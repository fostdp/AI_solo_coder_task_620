import type { PlatingParams } from '@shared/types';
import { GRID_W, GRID_H } from '../lib/constants';

export interface FillMetrics {
  totalViaCells: number;
  filledCells: number;
  voidCells: number;
  voidPercent: number;
  voidVolume: number;
  bottomFillRatio: number;
  mouthFillRatio: number;
  avgDepositRate: number;
  maxDepositRate: number;
  depositionEfficiency: number;
  thruSiliconResistance: number;
  frontHeight: number[];
  frontRoughness: number;
}

export interface SimState {
  copper: Uint8Array;
  accelerator: Float32Array;
  suppressor: Float32Array;
  cuIon: Float32Array;
  depositionProgress: Float32Array;
  frontHeight: Float32Array;
  time: number;
  fillPercent: number;
  avgDepositRate: number;
  hasVoid: boolean;
  voidPercent: number;
  voidVolume: number;
  metrics: FillMetrics | null;
  done: boolean;
}

export function createInitialState(): SimState {
  return {
    copper: new Uint8Array(GRID_W * GRID_H),
    accelerator: new Float32Array(GRID_W * GRID_H),
    suppressor: new Float32Array(GRID_W * GRID_H),
    cuIon: new Float32Array(GRID_W * GRID_H),
    depositionProgress: new Float32Array(GRID_W * GRID_H),
    frontHeight: new Float32Array(GRID_W),
    time: 0,
    fillPercent: 0,
    avgDepositRate: 0,
    hasVoid: false,
    voidPercent: 0,
    voidVolume: 0,
    metrics: null,
    done: false,
  };
}

const idx = (x: number, y: number) => y * GRID_W + x;

const BULK_CU = 0.25;
const K_ACC = 5e-5;
const K_SUP = 8e-5;
const ALPHA_ACC = 2.5;
const K_TRANSFER = 0.15;
const Z_CU = 2;
const F_FARADAY = 96485;
const R_GAS = 8.314;
const RATE_SCALE = 80;
const STERIC_HINDRANCE = 0.85;

function langmuirSup(C: number): number {
  return C / (C + K_SUP);
}

function langmuirAcc(C: number): number {
  return C / (C + K_ACC);
}

export function initConcentrations(state: SimState, params: PlatingParams) {
  const { accelerator, suppressor, copper, cuIon, depositionProgress, frontHeight } = state;
  accelerator.fill(0);
  suppressor.fill(0);
  copper.fill(0);
  cuIon.fill(0);
  depositionProgress.fill(0);
  frontHeight.fill(0);
  const centerX = GRID_W / 2;
  const radius = Math.max(2, Math.round(params.viaDiameter / 4));
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const i = idx(x, y);
      const dx = x - centerX;
      const isVia = Math.abs(dx) <= radius && y > 0;
      cuIon[i] = BULK_CU;
      if (!isVia) {
        accelerator[i] = params.acceleratorConcentration;
        suppressor[i] = params.suppressorConcentration;
      } else {
        accelerator[i] = params.acceleratorConcentration * 0.3;
        suppressor[i] = params.suppressorConcentration * 0.3;
      }
    }
  }
}

function computeStericDiffusion(
  x: number,
  y: number,
  currentFront: number,
  radius: number,
  centerX: number,
): number {
  const dx = x - centerX;
  const insideVia = Math.abs(dx) <= radius && y > 0;

  if (!insideVia) return 1.0;

  const depthFromFront = Math.max(0, y - currentFront);
  const depthRatio = Math.min(1, depthFromFront / (GRID_H * 0.5));

  const geometricHindrance = 1 - depthRatio * 0.4;
  const openingRatio = Math.max(0.3, 1 - (currentFront / GRID_H) * 0.3);

  return geometricHindrance * openingRatio;
}

export function stepSim(state: SimState, params: PlatingParams, dt = 0.05): SimState {
  if (state.done) return state;
  const { copper, accelerator, suppressor, cuIon, depositionProgress, frontHeight } = state;
  const newCopper = new Uint8Array(copper);
  const newAcc = new Float32Array(accelerator);
  const newSup = new Float32Array(suppressor);
  const newCuIon = new Float32Array(cuIon);
  const newProgress = new Float32Array(depositionProgress);
  const newFront = new Float32Array(frontHeight);

  const centerX = GRID_W / 2;
  const radius = Math.max(2, Math.round(params.viaDiameter / 4));

  for (let x = 0; x < GRID_W; x++) {
    if (Math.abs(x - centerX) <= radius) {
      let frontY = 0;
      for (let y = 1; y < GRID_H; y++) {
        if (newCopper[idx(x, y)]) {
          frontY = y;
        }
      }
      newFront[x] = frontY;
    }
  }

  const D = params.diffusionCoefficient;
  const D_Cu = D * 0.6;
  const dx = 1;
  const kAcc = D * dt / (dx * dx);
  const kSup = D * dt / (dx * dx);
  const kCu = D_Cu * dt / (dx * dx);

  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const i = idx(x, y);
      if (copper[i]) {
        newAcc[i] = 0;
        newSup[i] = 0;
        newCuIon[i] = 0;
        continue;
      }

      const currentFrontAtX = newFront[x];
      const stericFactor = computeStericDiffusion(x, y, currentFrontAtX, radius, centerX);

      let a = 0, s = 0, cu = 0, n = 0;
      if (x > 0 && !copper[i - 1]) {
        a += accelerator[i - 1];
        s += suppressor[i - 1];
        cu += cuIon[i - 1];
        n++;
      }
      if (x < GRID_W - 1 && !copper[i + 1]) {
        a += accelerator[i + 1];
        s += suppressor[i + 1];
        cu += cuIon[i + 1];
        n++;
      }
      if (y > 0 && !copper[i - GRID_W]) {
        a += accelerator[i - GRID_W];
        s += suppressor[i - GRID_W];
        cu += cuIon[i - GRID_W];
        n++;
      }
      if (y < GRID_H - 1 && !copper[i + GRID_W]) {
        a += accelerator[i + GRID_W];
        s += suppressor[i + GRID_W];
        cu += cuIon[i + GRID_W];
        n++;
      }

      if (n > 0) {
        const lapA = a - n * accelerator[i];
        const lapS = s - n * suppressor[i];
        const lapCu = cu - n * cuIon[i];

        const accSteric = stericFactor;
        const supSteric = stericFactor * 0.9;
        const cuSteric = stericFactor;

        newAcc[i] = Math.max(0, accelerator[i] + kAcc * lapA * accSteric);
        newSup[i] = Math.max(0, suppressor[i] + kSup * lapS * supSteric);
        newCuIon[i] = Math.max(0.001, cuIon[i] + kCu * lapCu * cuSteric);
      } else {
        newAcc[i] = accelerator[i];
        newSup[i] = suppressor[i];
        newCuIon[i] = cuIon[i];
      }
    }
  }

  for (let x = 0; x < GRID_W; x++) {
    newCuIon[idx(x, 0)] = BULK_CU;
    newAcc[idx(x, 0)] = params.acceleratorConcentration;
    newSup[idx(x, 0)] = params.suppressorConcentration;
  }

  const J = params.currentDensity;
  const D_eff = params.diffusionCoefficient;
  const delta = Math.max(2, radius);
  const iLimiting = (Z_CU * F_FARADAY * D_eff * BULK_CU) / (delta * 1e-4);

  let deposited = 0;
  let rateSum = 0;
  let rateCount = 0;
  let maxRate = 0;

  const depositionOrder: { x: number; y: number; rate: number }[] = [];

  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const i = idx(x, y);
      if (copper[i]) continue;

      const hasCopperNeighbor =
        (x > 0 && copper[i - 1]) ||
        (x < GRID_W - 1 && copper[i + 1]) ||
        (y > 0 && copper[i - GRID_W]) ||
        (y < GRID_H - 1 && copper[i + GRID_W]) ||
        (y === 0);

      if (!hasCopperNeighbor) continue;

      const dxFromCenter = x - centerX;
      const insideVia = Math.abs(dxFromCenter) <= radius && y > 0;

      const currentFrontAtX = newFront[x];
      const frontDistance = Math.max(0, y - currentFrontAtX);
      const frontPenalty = Math.exp(-frontDistance * STERIC_HINDRANCE / GRID_H);

      const localCu = newCuIon[i];
      let localCuRatio = localCu / BULK_CU;

      if (insideVia) {
        const depthRatio = Math.min(1, y / (GRID_H * 0.8));
        const massTransportPenalty = 1 - depthRatio * 0.5;
        localCuRatio *= massTransportPenalty;
      }

      localCuRatio *= frontPenalty;

      const thetaSup = langmuirSup(newSup[i]);
      const thetaAcc = langmuirAcc(newAcc[i]);

      const kineticRate =
        (J / 50) *
        (1 - thetaSup) *
        (1 + ALPHA_ACC * thetaAcc) *
        frontPenalty;

      const transportLimitedRate =
        (Math.max(0.1, localCuRatio) * iLimiting) / 50 *
        (1 - thetaSup * 0.3) *
        (1 + ALPHA_ACC * thetaAcc * 0.5);

      const rate = Math.min(kineticRate, transportLimitedRate) * dt * RATE_SCALE;

      if (rate > 0) {
        depositionOrder.push({ x, y, rate });
      }
    }
  }

  depositionOrder.sort((a, b) => {
    const frontA = newFront[a.x];
    const frontB = newFront[b.x];
    const frontDiffA = Math.abs(a.y - frontA);
    const frontDiffB = Math.abs(b.y - frontB);
    if (frontDiffA !== frontDiffB) return frontDiffA - frontDiffB;
    return a.y - b.y;
  });

  for (const dep of depositionOrder) {
    const i = idx(dep.x, dep.y);
    if (newCopper[i]) continue;

    const hasCopperNeighbor =
      (dep.x > 0 && newCopper[i - 1]) ||
      (dep.x < GRID_W - 1 && newCopper[i + 1]) ||
      (dep.y > 0 && newCopper[i - GRID_W]) ||
      (dep.y < GRID_H - 1 && newCopper[i + GRID_W]) ||
      (dep.y === 0);

    if (!hasCopperNeighbor) continue;

    rateSum += dep.rate;
    rateCount++;
    if (dep.rate > maxRate) maxRate = dep.rate;

    const newProg = (newProgress[i] || 0) + dep.rate;
    if (newProg >= 1) {
      newCopper[i] = 1;
      newAcc[i] = 0;
      newSup[i] = 0;
      newCuIon[i] = 0;
      newProgress[i] = 0;
      deposited++;

      if (dep.y > newFront[dep.x] && Math.abs(dep.x - centerX) <= radius) {
        newFront[dep.x] = dep.y;
      }

      const insideVia = Math.abs(dep.x - centerX) <= radius && dep.y > 0;
      if (insideVia) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dxi = -1; dxi <= 1; dxi++) {
            const nx = dep.x + dxi, ny = dep.y + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
              const ni = idx(nx, ny);
              if (!newCopper[ni] && !copper[ni]) {
                newCuIon[ni] = Math.max(0.001, newCuIon[ni] * STERIC_HINDRANCE);
              }
            }
          }
        }
      }
    } else {
      newProgress[i] = newProg;
    }
  }

  state.copper = newCopper;
  state.accelerator = newAcc;
  state.suppressor = newSup;
  state.cuIon = newCuIon;
  state.depositionProgress = newProgress;
  state.frontHeight = newFront;

  let totalVia = 0, filledVia = 0, voidCells = 0;
  let bottomRegion = 0, bottomFilled = 0;
  let mouthRegion = 0, mouthFilled = 0;
  const bottomThreshold = Math.floor(GRID_H * 0.7);
  const mouthThreshold = Math.floor(GRID_H * 0.25);

  for (let y = 1; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const dxX = x - centerX;
      if (Math.abs(dxX) <= radius) {
        totalVia++;
        const i = idx(x, y);
        if (newCopper[i]) filledVia++;
        if (y >= bottomThreshold) { bottomRegion++; if (newCopper[i]) bottomFilled++; }
        if (y <= mouthThreshold) { mouthRegion++; if (newCopper[i]) mouthFilled++; }
      }
    }
  }
  const fillPercent = totalVia ? (filledVia / totalVia) * 100 : 0;

  let hasVoid = false;
  if (fillPercent > 25 && fillPercent < 98) {
    for (let y = 2; y < GRID_H - 2; y++) {
      for (let x = 1; x < GRID_W - 1; x++) {
        const i = idx(x, y);
        if (newCopper[i]) continue;
        const dxc = x - centerX;
        if (Math.abs(dxc) > radius) continue;
        const enclosed =
          newCopper[i - 1] && newCopper[i + 1] &&
          newCopper[i - GRID_W] && newCopper[i + GRID_W];
        if (enclosed) {
          voidCells++;
        }
      }
    }
    hasVoid = voidCells > 0;
  }

  const frontHeights: number[] = [];
  for (let x = 0; x < GRID_W; x++) {
    if (Math.abs(x - centerX) <= radius) {
      frontHeights.push(newFront[x]);
    }
  }
  const avgFront = frontHeights.length > 0
    ? frontHeights.reduce((a, b) => a + b, 0) / frontHeights.length
    : 0;
  const frontRoughness = frontHeights.length > 0
    ? Math.sqrt(frontHeights.reduce((sum, h) => sum + (h - avgFront) ** 2, 0) / frontHeights.length)
    : 0;

  const voidPercent = totalVia ? (voidCells / totalVia) * 100 : 0;
  const voidVolume = voidCells;
  const avgRate = rateCount > 0 ? rateSum / rateCount : 0;
  const efficiency = iLimiting > 0 ? Math.min(1, (avgRate / RATE_SCALE) / (iLimiting / 50)) : 0;

  const metrics: FillMetrics = {
    totalViaCells: totalVia,
    filledCells: filledVia,
    voidCells,
    voidPercent,
    voidVolume,
    bottomFillRatio: bottomRegion ? bottomFilled / bottomRegion : 0,
    mouthFillRatio: mouthRegion ? mouthFilled / mouthRegion : 0,
    avgDepositRate: avgRate / dt,
    maxDepositRate: maxRate / dt,
    depositionEfficiency: efficiency,
    thruSiliconResistance: 1 / Math.max(0.01, efficiency),
    frontHeight: Array.from(frontHeights),
    frontRoughness,
  };

  state.time += dt;
  state.fillPercent = fillPercent;
  state.avgDepositRate = deposited / Math.max(dt, 1e-3);
  state.hasVoid = hasVoid;
  state.voidPercent = voidPercent;
  state.voidVolume = voidVolume;
  state.metrics = metrics;
  state.done = fillPercent >= 99.5;
  return state;
}

export function computeFillMetrics(state: SimState, params: PlatingParams): FillMetrics {
  const centerX = GRID_W / 2;
  const radius = Math.max(2, Math.round(params.viaDiameter / 4));
  let totalVia = 0, filledVia = 0, voidCells = 0;
  let bottomRegion = 0, bottomFilled = 0;
  let mouthRegion = 0, mouthFilled = 0;
  const bottomThreshold = Math.floor(GRID_H * 0.7);
  const mouthThreshold = Math.floor(GRID_H * 0.25);

  for (let y = 1; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const dxc = x - centerX;
      if (Math.abs(dxc) <= radius) {
        totalVia++;
        const i = idx(x, y);
        if (state.copper[i]) filledVia++;
        if (y >= bottomThreshold) { bottomRegion++; if (state.copper[i]) bottomFilled++; }
        if (y <= mouthThreshold) { mouthRegion++; if (state.copper[i]) mouthFilled++; }
      }
    }
  }

  const fillPercent = totalVia ? (filledVia / totalVia) * 100 : 0;

  if (fillPercent > 25 && fillPercent < 98) {
    for (let y = 2; y < GRID_H - 2; y++) {
      for (let x = 1; x < GRID_W - 1; x++) {
        const i = idx(x, y);
        if (state.copper[i]) continue;
        const dxc = x - centerX;
        if (Math.abs(dxc) > radius) continue;
        const enclosed =
          state.copper[i - 1] && state.copper[i + 1] &&
          state.copper[i - GRID_W] && state.copper[i + GRID_W];
        if (enclosed) voidCells++;
      }
    }
  }

  const voidPercent = totalVia ? (voidCells / totalVia) * 100 : 0;
  const voidVolume = voidCells;
  const avgRate = state.avgDepositRate;
  const D_eff = params.diffusionCoefficient;
  const iLimiting = (Z_CU * F_FARADAY * D_eff * BULK_CU) / (Math.max(2, radius) * 1e-4);
  const efficiency = iLimiting > 0 ? Math.min(1, (avgRate / RATE_SCALE) / (iLimiting / 50)) : 0;

  const frontHeights: number[] = [];
  for (let x = 0; x < GRID_W; x++) {
    if (Math.abs(x - centerX) <= radius) {
      let frontY = 0;
      for (let y = GRID_H - 1; y >= 0; y--) {
        if (state.copper[idx(x, y)]) {
          frontY = y;
          break;
        }
      }
      frontHeights.push(frontY);
    }
  }
  const avgFront = frontHeights.length > 0
    ? frontHeights.reduce((a, b) => a + b, 0) / frontHeights.length
    : 0;
  const frontRoughness = frontHeights.length > 0
    ? Math.sqrt(frontHeights.reduce((sum, h) => sum + (h - avgFront) ** 2, 0) / frontHeights.length)
    : 0;

  return {
    totalViaCells: totalVia,
    filledCells: filledVia,
    voidCells,
    voidPercent,
    voidVolume,
    bottomFillRatio: bottomRegion ? bottomFilled / bottomRegion : 0,
    mouthFillRatio: mouthRegion ? mouthFilled / mouthRegion : 0,
    avgDepositRate: avgRate,
    maxDepositRate: state.metrics?.maxDepositRate ?? avgRate,
    depositionEfficiency: efficiency,
    thruSiliconResistance: 1 / Math.max(0.01, efficiency),
    frontHeight: frontHeights,
    frontRoughness,
  };
}

export function getCrossSection(state: SimState): number[] {
  const arr = new Array<number>(GRID_W * GRID_H);
  for (let i = 0; i < arr.length; i++) arr[i] = state.copper[i];
  return arr;
}
