import { Play, Pause, RotateCcw, FastForward } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

interface PlaybackBarProps {
  onReset?: () => void;
}

export default function PlaybackBar({ onReset }: PlaybackBarProps) {
  const playing = useAppStore((s) => s.playing);
  const play = useAppStore((s) => s.play);
  const pause = useAppStore((s) => s.pause);
  const appReset = useAppStore((s) => s.reset);
  const step = useAppStore((s) => s.step);
  const speed = useAppStore((s) => s.speed);
  const setSpeed = useAppStore((s) => s.setSpeed);
  const sim = useAppStore((s) => s.sim);
  const progress = useAppStore((s) => s.progress);

  const handleReset = () => {
    if (onReset) {
      onReset();
    } else {
      appReset();
    }
  };

  return (
    <div className="glass rounded-xl p-3 flex items-center gap-3 flex-wrap">
      <button className="btn btn-primary" onClick={playing ? pause : play}>
        {playing ? <Pause size={14} /> : <Play size={14} />}
        {playing ? '暂停' : '播放'}
      </button>
      <button className="btn" onClick={step}>
        <FastForward size={14} /> 单步
      </button>
      <button className="btn" onClick={handleReset}>
        <RotateCcw size={14} /> 重置
      </button>

      <div className="flex items-center gap-2 ml-2">
        <span className="text-xs text-slate-400">速度</span>
        {[1, 2, 4].map((v) => (
          <button
            key={v}
            className={`text-xs px-2 py-1 rounded-md border ${
              speed === v
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'border-slate-700 text-slate-300 hover:border-cyan-500/50'
            }`}
            onClick={() => setSpeed(v)}
          >
            {v}x
          </button>
        ))}
      </div>

      {progress > 0 && progress < 100 && (
        <div className="flex items-center gap-2 ml-2">
          <span className="text-xs text-slate-400">进度</span>
          <div className="w-24 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-cyan-500 transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-xs text-cyan-400">{progress.toFixed(0)}%</span>
        </div>
      )}

      <div className="ml-auto flex items-center gap-4 text-xs font-mono">
        <div className="text-slate-400">
          t = <span className="text-cyan-300">{sim.time.toFixed(2)}</span> s
        </div>
        <div className="text-slate-400">
          填充 <span className="text-copper">{sim.fillPercent.toFixed(1)}%</span>
        </div>
        {sim.hasVoid && (
          <div className="px-2 py-1 rounded-md bg-red-500/15 border border-red-400/50 text-red-300">
            ⚠ 空洞形成
          </div>
        )}
      </div>
    </div>
  );
}
