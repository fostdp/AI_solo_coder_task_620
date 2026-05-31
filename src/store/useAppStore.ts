import { create } from 'zustand';
import type { PlatingParams, SnapshotRecord, FillMetrics } from '@shared/types';
import { DEFAULT_PARAMS } from '../lib/constants';

interface WorkerSimState {
  copper: Uint8Array | null;
  accelerator: Float32Array | null;
  suppressor: Float32Array | null;
  cuIon: Float32Array | null;
  fillPercent: number;
  avgDepositRate: number;
  hasVoid: boolean;
  voidPercent: number;
  voidVolume: number;
  frontHeight: Float32Array | null;
  metrics: FillMetrics | null;
  time: number;
  done: boolean;
}

interface AppState {
  params: PlatingParams;
  sim: WorkerSimState;
  playing: boolean;
  speed: number;
  snapshots: SnapshotRecord[];
  progress: number;
  error: string | null;
  setParam: <K extends keyof PlatingParams>(key: K, value: PlatingParams[K]) => void;
  setParams: (params: PlatingParams) => void;
  reset: () => void;
  play: () => void;
  pause: () => void;
  setSpeed: (speed: number) => void;
  step: () => void;
  setSimState: (state: Partial<WorkerSimState>) => void;
  setSnapshots: (snapshots: SnapshotRecord[]) => void;
  setProgress: (progress: number) => void;
  setError: (error: string | null) => void;
}

const initialSim: WorkerSimState = {
  copper: null,
  accelerator: null,
  suppressor: null,
  cuIon: null,
  fillPercent: 0,
  avgDepositRate: 0,
  hasVoid: false,
  voidPercent: 0,
  voidVolume: 0,
  frontHeight: null,
  metrics: null,
  time: 0,
  done: false,
};

export const useAppStore = create<AppState>((set, get) => ({
  params: { ...DEFAULT_PARAMS },
  sim: initialSim,
  playing: false,
  speed: 1,
  snapshots: [],
  progress: 0,
  error: null,

  setParam: (key, value) => {
    const params = { ...get().params, [key]: value };
    set({ params });
    set({ sim: initialSim, playing: false, progress: 0, error: null });
  },

  setParams: (params) => {
    set({ params: { ...params } });
    set({ sim: initialSim, playing: false, progress: 0, error: null });
  },

  reset: () => {
    set({ sim: initialSim, playing: false, progress: 0, error: null });
  },

  play: () => set({ playing: true }),
  pause: () => set({ playing: false }),
  setSpeed: (speed) => set({ speed }),
  step: () => {},
  setSimState: (state) => set((prev) => ({ sim: { ...prev.sim, ...state } })),
  setSnapshots: (snapshots) => set({ snapshots }),
  setProgress: (progress) => set({ progress }),
  setError: (error) => set({ error }),
}));

export type { WorkerSimState };
