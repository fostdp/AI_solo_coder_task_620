import { useAppStore } from '@/store/useAppStore';
import { PARAM_RANGES } from '@/lib/constants';
import type { PlatingParams } from '@shared/types';

function formatVal(key: keyof PlatingParams, val: number) {
  if (val >= 1000 || val < 0.01) return val.toExponential(2);
  return val.toFixed(Math.abs(val) < 1 ? 4 : 2);
}

export default function ParameterPanel() {
  const params = useAppStore((s) => s.params);
  const setParam = useAppStore((s) => s.setParam);

  const groups: { title: string; keys: (keyof PlatingParams)[] }[] = [
    { title: '电沉积参数', keys: ['currentDensity', 'temperature'] },
    { title: '添加剂', keys: ['acceleratorConcentration', 'suppressorConcentration', 'diffusionCoefficient'] },
    { title: 'TSV 几何', keys: ['viaDiameter', 'viaDepth'] },
  ];

  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <div key={g.title} className="glass rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-widest text-slate-400 mb-3">{g.title}</div>
          <div className="space-y-3">
            {g.keys.map((k) => {
              const r = PARAM_RANGES[k];
              return (
                <div key={k}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm text-slate-200">{r.label}</label>
                    <span className="text-xs font-mono text-cyan-300">
                      {formatVal(k, params[k])} {r.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={r.min}
                    max={r.max}
                    step={r.step}
                    value={params[k]}
                    onChange={(e) => setParam(k, parseFloat(e.target.value))}
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                    <span>{r.min}</span>
                    <span>{r.max}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
