import React, { useEffect, useRef, useState } from 'react';
import { Activity, Cpu, User, LogOut } from 'lucide-react';
import SimulationCanvas from '@/components/SimulationCanvas';
import ParameterPanel from '@/components/ParameterPanel';
import PlaybackBar from '@/components/PlaybackBar';
import SnapshotDrawer from '@/components/SnapshotDrawer';
import StatsPanel from '@/components/StatsPanel';
import AuthModal from '@/components/AuthModal';
import { useSimulationWorker } from '@/hooks/useSimulationWorker';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

export default function Home() {
  const { state: workerState, init, step, run, stop, reset } = useSimulationWorker();
  const params = useAppStore((s) => s.params);
  const playing = useAppStore((s) => s.playing);
  const setSimState = useAppStore((s) => s.setSimState);
  const setProgress = useAppStore((s) => s.setProgress);
  const setError = useAppStore((s) => s.setError);
  const appReset = useAppStore((s) => s.reset);

  const { user, isAuthenticated, logout, checkAuth } = useAuthStore();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const paramsRef = useRef(params);
  paramsRef.current = params;

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    init(paramsRef.current);
  }, [init]);

  useEffect(() => {
    if (workerState.copper) {
      setSimState({
        copper: workerState.copper,
        accelerator: workerState.accelerator,
        suppressor: workerState.suppressor,
        cuIon: workerState.cuIon,
        fillPercent: workerState.fillPercent,
        avgDepositRate: workerState.avgDepositRate,
        hasVoid: workerState.hasVoid,
        voidPercent: workerState.voidPercent,
        voidVolume: workerState.voidVolume,
        frontHeight: workerState.frontHeight,
        metrics: workerState.metrics,
        time: workerState.time,
        done: workerState.done,
      });
    }
    if (workerState.error) {
      setError(workerState.error);
    }
  }, [workerState, setSimState, setError]);

  useEffect(() => {
    setProgress(workerState.progress);
  }, [workerState.progress, setProgress]);

  useEffect(() => {
    if (playing) {
      run(1000, 0.05);
    } else {
      stop();
    }
    return () => stop();
  }, [playing, run, stop]);

  const handleReset = () => {
    appReset();
    reset();
    init(paramsRef.current);
  };

  const handleAuthClick = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setShowAuthModal(true);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-6 py-4 flex items-center gap-3 border-b border-slate-800/80 backdrop-blur bg-ink/40">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-copper to-amber-700 flex items-center justify-center glow-copper">
          <Cpu size={18} className="text-white" />
        </div>
        <div>
          <h1 className="font-display text-lg font-semibold tracking-tight text-slate-100">
            硅通孔 (TSV) 铜电镀填充模拟器
          </h1>
          <p className="text-[11px] text-slate-400 font-mono">
            Cu Electroplating · Through-Silicon-Via Filling Simulation
          </p>
        </div>
        <div className="ml-auto flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Activity size={12} className="text-emerald-400" /> Web Worker 后台执行
          </div>

          {isAuthenticated && user ? (
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-300">
                <User size={14} className="inline mr-1" />
                {user.username}
              </span>
              <button
                onClick={logout}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
              >
                <LogOut size={14} />
                登出
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleAuthClick('login')}
                className="text-xs text-slate-300 hover:text-white transition-colors px-3 py-1"
              >
                登录
              </button>
              <button
                onClick={() => handleAuthClick('register')}
                className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded transition-colors"
              >
                注册
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 grid grid-cols-12 gap-4 p-4">
        <section className="col-span-12 xl:col-span-8 flex flex-col gap-4">
          <div className="glass rounded-xl p-3 h-[560px] relative overflow-hidden">
            <div className="absolute top-3 left-4 text-[11px] uppercase tracking-widest text-slate-400 z-10">
              Simulation Workspace
            </div>
            <div className="absolute top-3 right-4 text-[10px] font-mono text-slate-500 z-10">
              2D Cross-Section View
            </div>
            <div className="w-full h-full pt-6">
              <SimulationCanvas />
            </div>
          </div>

          <PlaybackBar onReset={handleReset} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass rounded-xl p-4">
              <h3 className="text-xs uppercase tracking-widest text-slate-400 mb-2">
                模型说明
              </h3>
              <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
                <li>• 电沉积速率 v ∝ J · f(C_acc, C_sup)，加速剂促进底部填充。</li>
                <li>• 传质采用显式有限差分：∂C/∂t = D · ∇²C。</li>
                <li>• 空洞判定：被铜完全包围的未填充单元即认为空洞。</li>
                <li>• 网格 80 × 200，仿真在 Web Worker 中后台执行。</li>
              </ul>
            </div>
            <StatsPanel />
          </div>
        </section>

        <aside className="col-span-12 xl:col-span-4 flex flex-col gap-4 min-h-0">
          <ParameterPanel />
          <div className="h-[420px]">
            <SnapshotDrawer />
          </div>
        </aside>
      </main>

      <footer className="px-6 py-3 text-[10px] text-slate-500 text-center border-t border-slate-800/80">
        © {new Date().getFullYear()} TSV Cu-Plating Lab · 简化教学模型，仅供工艺探索与演示
      </footer>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        defaultMode={authMode}
      />
    </div>
  );
}
