import { useAppStore } from '@/store/useAppStore';

export default function StatsPanel() {
  const sim = useAppStore((s) => s.sim);
  const params = useAppStore((s) => s.params);
  const m = sim.metrics;

  const rows = [
    { label: '填充率', value: `${sim.fillPercent.toFixed(1)} %`, color: 'text-copper' },
    { label: '空洞体积占比', value: `${sim.voidPercent.toFixed(2)} %`, color: sim.hasVoid ? 'text-red-400' : 'text-emerald-400' },
    { label: '空洞体积', value: `${sim.voidVolume} cells`, color: sim.hasVoid ? 'text-red-400' : 'text-emerald-400' },
    { label: '前沿粗糙度', value: m ? `${m.frontRoughness.toFixed(2)}` : '—', color: 'text-cyan-300' },
    { label: '沉积速率', value: `${sim.avgDepositRate.toFixed(1)} cells/s`, color: 'text-cyan-300' },
    { label: '空洞风险', value: sim.hasVoid ? '已形成' : '正常', color: sim.hasVoid ? 'text-red-400' : 'text-emerald-400' },
    { label: '电流密度', value: `${params.currentDensity.toFixed(1)} mA/cm²`, color: 'text-slate-200' },
    { label: '加速剂', value: params.acceleratorConcentration.toExponential(2), color: 'text-slate-200' },
    { label: '抑制剂', value: params.suppressorConcentration.toExponential(2), color: 'text-slate-200' },
    { label: '沉积效率', value: m ? `${(m.depositionEfficiency * 100).toFixed(1)}%` : '—', color: 'text-cyan-300' },
  ];

  return (
    <div className="glass rounded-xl p-4">
      <h3 className="text-xs uppercase tracking-widest text-slate-400 mb-3">实时统计</h3>
      <div className="grid grid-cols-2 gap-3">
        {rows.map((r) => (
          <div key={r.label} className="rounded-lg bg-slate-900/50 border border-slate-800 p-2">
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">{r.label}</div>
            <div className={`font-mono text-sm mt-0.5 ${r.color}`}>{r.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
