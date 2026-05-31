import type { PlatingParams, FillMetrics } from '../../shared/types';
import { createInitialState, initConcentrations, stepSim } from './engine';

export interface WorkerMessage {
  type: 'init' | 'step' | 'run' | 'stop' | 'reset';
  params?: PlatingParams;
  steps?: number;
  dt?: number;
}

export interface WorkerResponse {
  type: 'state' | 'progress' | 'done' | 'error';
  state?: {
    copper: Uint8Array;
    accelerator: Float32Array;
    suppressor: Float32Array;
    cuIon: Float32Array;
    fillPercent: number;
    avgDepositRate: number;
    hasVoid: boolean;
    voidPercent: number;
    voidVolume: number;
    frontHeight: Float32Array;
    metrics: FillMetrics | null;
    time: number;
    done: boolean;
  };
  progress?: number;
  error?: string;
}

let state: ReturnType<typeof createInitialState> | null = null;
let params: PlatingParams | null = null;
let isRunning = false;

self.onmessage = async (e: MessageEvent<WorkerMessage>) => {
  const { type } = e.data;

  try {
    switch (type) {
      case 'init':
        handleInit(e.data.params!);
        break;
      case 'step':
        handleStep(e.data.steps || 1, e.data.dt || 0.05);
        break;
      case 'run':
        handleRun(e.data.steps || 1000, e.data.dt || 0.05);
        break;
      case 'stop':
        isRunning = false;
        break;
      case 'reset':
        handleReset();
        break;
    }
  } catch (err) {
    postMessage({
      type: 'error',
      error: err instanceof Error ? err.message : String(err),
    } as WorkerResponse);
  }
};

function handleInit(p: PlatingParams) {
  params = p;
  state = createInitialState();
  initConcentrations(state, params);
  sendState();
}

function handleStep(steps: number, dt: number) {
  if (!state || !params) {
    throw new Error('Simulation not initialized');
  }

  for (let i = 0; i < steps; i++) {
    stepSim(state, params, dt);
  }
  sendState();
}

async function handleRun(steps: number, dt: number) {
  if (!state || !params) {
    throw new Error('Simulation not initialized');
  }

  isRunning = true;
  const batchSize = 50;

  for (let i = 0; i < steps && isRunning; i += batchSize) {
    const currentBatch = Math.min(batchSize, steps - i);

    for (let j = 0; j < currentBatch && isRunning; j++) {
      stepSim(state, params, dt);
      if (state.done) {
        isRunning = false;
        break;
      }
    }

    sendState();

    const progress = Math.min(100, ((i + currentBatch) / steps) * 100);
    postMessage({ type: 'progress', progress } as WorkerResponse);

    if (isRunning) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }

  postMessage({ type: 'done' } as WorkerResponse);
}

function handleReset() {
  if (!params) {
    throw new Error('Simulation not initialized');
  }
  state = createInitialState();
  initConcentrations(state, params);
  sendState();
}

function sendState() {
  if (!state) return;

  postMessage({
    type: 'state',
    state: {
      copper: state.copper.slice(),
      accelerator: state.accelerator.slice(),
      suppressor: state.suppressor.slice(),
      cuIon: state.cuIon.slice(),
      fillPercent: state.fillPercent,
      avgDepositRate: state.avgDepositRate,
      hasVoid: state.hasVoid,
      voidPercent: state.voidPercent,
      voidVolume: state.voidVolume,
      frontHeight: state.frontHeight.slice(),
      metrics: state.metrics,
      time: state.time,
      done: state.done,
    },
  } as WorkerResponse);
}
