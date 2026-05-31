import { useEffect, useRef, useCallback, useState } from 'react';
import type { PlatingParams, FillMetrics } from '../../shared/types';
import type { WorkerMessage, WorkerResponse } from '../simulation/simulation.worker';

export interface SimulationWorkerState {
  isRunning: boolean;
  isInitialized: boolean;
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
  progress: number;
  error: string | null;
}

const initialState: SimulationWorkerState = {
  isRunning: false,
  isInitialized: false,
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
  progress: 0,
  error: null,
};

export function useSimulationWorker() {
  const workerRef = useRef<Worker | null>(null);
  const [state, setState] = useState<SimulationWorkerState>(initialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (typeof Worker !== 'undefined') {
      workerRef.current = new Worker(
        new URL('../simulation/simulation.worker.ts', import.meta.url),
        { type: 'module' }
      );

      workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const { type } = e.data;

        switch (type) {
          case 'state':
            setState(prev => ({
              ...prev,
              copper: e.data.state!.copper,
              accelerator: e.data.state!.accelerator,
              suppressor: e.data.state!.suppressor,
              cuIon: e.data.state!.cuIon,
              fillPercent: e.data.state!.fillPercent,
              avgDepositRate: e.data.state!.avgDepositRate,
              hasVoid: e.data.state!.hasVoid,
              voidPercent: e.data.state!.voidPercent,
              voidVolume: e.data.state!.voidVolume,
              frontHeight: e.data.state!.frontHeight,
              metrics: e.data.state!.metrics,
              time: e.data.state!.time,
              done: e.data.state!.done,
              isInitialized: true,
              error: null,
            }));
            break;
          case 'progress':
            setState(prev => ({
              ...prev,
              progress: e.data.progress!,
            }));
            break;
          case 'done':
            setState(prev => ({
              ...prev,
              isRunning: false,
              progress: 100,
            }));
            break;
          case 'error':
            setState(prev => ({
              ...prev,
              error: e.data.error!,
              isRunning: false,
            }));
            break;
        }
      };

      workerRef.current.onerror = (error) => {
        setState(prev => ({
          ...prev,
          error: error.message,
          isRunning: false,
        }));
      };
    }

    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  const sendMessage = useCallback((message: WorkerMessage) => {
    if (workerRef.current) {
      workerRef.current.postMessage(message);
    }
  }, []);

  const init = useCallback((params: PlatingParams) => {
    setState(prev => ({ ...prev, error: null, progress: 0 }));
    sendMessage({ type: 'init', params });
  }, [sendMessage]);

  const step = useCallback((steps: number = 1, dt: number = 0.05) => {
    sendMessage({ type: 'step', steps, dt });
  }, [sendMessage]);

  const run = useCallback((steps: number = 1000, dt: number = 0.05) => {
    setState(prev => ({ ...prev, isRunning: true, progress: 0 }));
    sendMessage({ type: 'run', steps, dt });
  }, [sendMessage]);

  const stop = useCallback(() => {
    sendMessage({ type: 'stop' });
    setState(prev => ({ ...prev, isRunning: false }));
  }, [sendMessage]);

  const reset = useCallback(() => {
    setState(prev => ({ ...prev, error: null, progress: 0, isRunning: false }));
    sendMessage({ type: 'reset' });
  }, [sendMessage]);

  return {
    state,
    init,
    step,
    run,
    stop,
    reset,
  };
}
