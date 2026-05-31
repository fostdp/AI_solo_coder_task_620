import { useEffect, useRef } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { GRID_W, GRID_H } from '@/lib/constants';

export default function SimulationCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sim = useAppStore((s) => s.sim);
  const params = useAppStore((s) => s.params);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pad = 24;
    const gridWidth = cssW - pad * 2;
    const gridHeight = cssH - pad * 2;
    const cellW = gridWidth / GRID_W;
    const cellH = gridHeight / GRID_H;

    ctx.clearRect(0, 0, cssW, cssH);

    const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    bgGrad.addColorStop(0, '#0b1020');
    bgGrad.addColorStop(1, '#050814');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_W; i += 10) {
      ctx.beginPath();
      ctx.moveTo(pad + i * cellW, pad);
      ctx.lineTo(pad + i * cellW, pad + gridHeight);
      ctx.stroke();
    }
    for (let j = 0; j <= GRID_H; j += 20) {
      ctx.beginPath();
      ctx.moveTo(pad, pad + j * cellH);
      ctx.lineTo(pad + gridWidth, pad + j * cellH);
      ctx.stroke();
    }

    const centerX = GRID_W / 2;
    const radius = Math.max(2, Math.round(params.viaDiameter / 4));

    const viaLeft = pad + (centerX - radius) * cellW;
    const viaRight = pad + (centerX + radius) * cellW;
    const viaTop = pad + 0 * cellH;
    const viaBottom = pad + GRID_H * cellH;

    ctx.fillStyle = 'rgba(12, 74, 110, 0.35)';
    ctx.fillRect(viaLeft, viaTop, viaRight - viaLeft, viaBottom - viaTop);

    ctx.strokeStyle = 'rgba(76, 201, 240, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(viaLeft, viaTop, viaRight - viaLeft, viaBottom - viaTop);

    const waferRectL = pad;
    const waferRectR = pad + gridWidth;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fillRect(waferRectL, viaTop, viaLeft - waferRectL, viaBottom - viaTop);
    ctx.fillRect(viaRight, viaTop, waferRectR - viaRight, viaBottom - viaTop);

    const imgData = ctx.getImageData(pad, viaTop, Math.ceil(gridWidth), Math.ceil(viaBottom - viaTop));
    const data = imgData.data;
    const imgW = imgData.width;
    const imgH = imgData.height;

    const maxAcc = Math.max(params.acceleratorConcentration, 1e-6);
    const maxSup = Math.max(params.suppressorConcentration, 1e-6);

    for (let py = 0; py < imgH; py++) {
      const gy = Math.floor((py / imgH) * GRID_H);
      for (let px = 0; px < imgW; px++) {
        const gx = Math.floor((px / imgW) * GRID_W);
        const dx = gx - centerX;
        if (Math.abs(dx) > radius) continue;
        const i = gy * GRID_W + gx;
        const off = (py * imgW + px) * 4;

        if (sim.copper[i]) {
          const grad = 1 - gy / GRID_H;
          data[off] = Math.min(255, 220 + grad * 30);
          data[off + 1] = Math.max(40, 130 - grad * 60);
          data[off + 2] = Math.max(30, 74 - grad * 30);
          data[off + 3] = 255;
        } else {
          const cuRatio = (sim.cuIon[i] || 0) / 0.25;
          const acc = Math.min(1, (sim.accelerator[i] || 0) / maxAcc);
          const sup = Math.min(1, (sim.suppressor[i] || 0) / maxSup);
          data[off] = Math.floor(40 + acc * 100 + sup * 20 + cuRatio * 80);
          data[off + 1] = Math.floor(110 + acc * 40 + sup * 80 + cuRatio * 30);
          data[off + 2] = Math.floor(160 + acc * 20 + sup * 60 + cuRatio * 40);
          data[off + 3] = 200;
        }
      }
    }
    ctx.putImageData(imgData, pad, viaTop);

    if (sim.hasVoid) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(viaLeft - 2, viaTop - 2, viaRight - viaLeft + 4, viaBottom - viaTop + 4);
    }

    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText('TSV 截面 (y 轴: 深度 →)', pad + 4, viaTop - 6);
  }, [sim, params]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block rounded-xl"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
