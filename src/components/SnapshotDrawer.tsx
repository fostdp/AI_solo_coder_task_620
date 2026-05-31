import { useEffect, useState } from 'react';
import { Save, Trash2, Loader2 } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { GRID_W, GRID_H } from '@/lib/constants';
import type { SnapshotRecord } from '@shared/types';

export default function SnapshotDrawer() {
  const sim = useAppStore((s) => s.sim);
  const params = useAppStore((s) => s.params);
  const setParams = useAppStore((s) => s.setParams);
  const snapshots = useAppStore((s) => s.snapshots);
  const setSnapshots = useAppStore((s) => s.setSnapshots);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/snapshots')
      .then((r) => r.json())
      .then((r) => {
        if (r.success) setSnapshots(r.data);
      })
      .finally(() => setLoading(false));
  }, [setSnapshots]);

  const getCrossSection = (): number[] => {
    const arr = new Array<number>(GRID_W * GRID_H);
    if (sim.copper) {
      for (let i = 0; i < arr.length; i++) arr[i] = sim.copper[i];
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = 0;
    }
    return arr;
  };

  const handleSave = async () => {
    setSaving(true);
    const body = {
      name: `快照 ${new Date().toLocaleString()}`,
      params,
      fillPercent: sim.fillPercent,
      hasVoid: sim.hasVoid,
      voidPercent: sim.voidPercent,
      voidVolume: sim.voidVolume,
      crossSection: getCrossSection(),
      metrics: sim.metrics,
    };
    const res = await fetch('/api/snapshots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.success) {
      setSnapshots([data.data, ...snapshots]);
    }
    setSaving(false);
  };

  const handleLoad = (snap: SnapshotRecord) => {
    setParams(snap.params);
  };

  const handleDelete = async (id: number) => {
    const res = await fetch(`/api/snapshots/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      setSnapshots(snapshots.filter((s) => s.id !== id));
    }
  };

  return (
    <div className="glass rounded-xl p-4 flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-display font-semibold text-slate-100">快照与历史</h3>
        <button
          className="btn btn-primary text-xs"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
          保存当前
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 space-y-2">
        {loading ? (
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <Loader2 size={12} className="animate-spin" /> 加载中…
          </div>
        ) : snapshots.length === 0 ? (
          <div className="text-xs text-slate-500 text-center py-8">
            暂无快照，点击"保存当前"创建一条历史记录。
          </div>
        ) : (
          snapshots.map((s) => (
            <div
              key={s.id}
              className="rounded-lg border border-slate-700/70 bg-slate-900/50 p-3 hover:border-cyan-500/40 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-slate-200 truncate">{s.name}</div>
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">{s.createdAt}</div>
                  <div className="mt-2 flex gap-2 text-[10px] font-mono flex-wrap">
                    <span className="text-copper">填充 {s.fillPercent.toFixed(0)}%</span>
                    {s.hasVoid && <span className="text-red-400">空洞 {s.voidPercent?.toFixed(1) ?? 0}%</span>}
                    {s.metrics && (
                      <span className="text-amber-400">
                        效率 {(s.metrics.depositionEfficiency * 100).toFixed(0)}%
                      </span>
                    )}
                    <span className="text-cyan-300">
                      J={s.params.currentDensity.toFixed(1)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <button
                    className="text-[10px] px-2 py-1 rounded border border-slate-700 text-slate-300 hover:border-cyan-400"
                    onClick={() => handleLoad(s)}
                  >
                    加载
                  </button>
                  <button
                    className="text-[10px] px-2 py-1 rounded border border-red-900/60 text-red-300 hover:border-red-400"
                    onClick={() => handleDelete(s.id)}
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
