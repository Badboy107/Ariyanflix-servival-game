import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, LocateFixed, MapPin, Minus, Plus, X } from 'lucide-react';
import { getDesertWeight, getTerrainHeight, LANDMARKS, WATER_LEVEL, WORLD_SIZE } from '../game/terrain';
import { HudSnapshot } from '../game/types';

interface IslandMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
}

export const IslandMapModal: React.FC<IslandMapModalProps> = ({ hud, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1.4);
  const [pan, setPan] = useState<{ x: number; z: number }>({ x: hud.playerX * 0.4, z: hud.playerZ * 0.4 });
  const dragRef = useRef<{ id: number; lastX: number; lastY: number } | null>(null);

  const terrainRaster = useMemo(() => {
    const res = 280;
    const off = document.createElement('canvas');
    off.width = res;
    off.height = res;
    const ctx = off.getContext('2d')!;
    const img = ctx.createImageData(res, res);
    const halfWorld = WORLD_SIZE / 2;

    for (let py = 0; py < res; py++) {
      const wz = ((py / (res - 1)) * 2 - 1) * halfWorld;
      for (let px = 0; px < res; px++) {
        const wx = ((px / (res - 1)) * 2 - 1) * halfWorld;
        const h = getTerrainHeight(wx, wz);
        const dw = getDesertWeight(wx, wz);
        const idx = (py * res + px) * 4;

        let r = 10;
        let g = 46;
        let b = 74;

        if (h < WATER_LEVEL - 0.15) {
          const depth = Math.max(0, Math.min(1, (WATER_LEVEL - h) / 9));
          r = Math.round(18 - depth * 10);
          g = Math.round(92 - depth * 54);
          b = Math.round(132 - depth * 64);
        } else if (h < WATER_LEVEL + 1.9) {
          r = 198;
          g = 178;
          b = 128;
        } else if (h < 22) {
          const shade = (h - 1.9) / 20.1;
          r = Math.round(46 + shade * 16);
          g = Math.round(118 - shade * 24);
          b = Math.round(58 - shade * 12);
          if (dw > 0.15) {
            r = Math.round(r * (1 - dw) + 212 * dw);
            g = Math.round(g * (1 - dw) + 172 * dw);
            b = Math.round(b * (1 - dw) + 102 * dw);
          }
        } else if (h < 34) {
          const t = (h - 22) / 12;
          r = Math.round(64 + t * 52 + dw * 40);
          g = Math.round(95 + t * 14 + dw * 20);
          b = Math.round(52 + t * 54);
        } else {
          const t = Math.min(1, (h - 34) / 26);
          r = Math.round(115 + t * 62);
          g = Math.round(110 + t * 56);
          b = Math.round(108 + t * 54);
        }

        if (h > WATER_LEVEL && Math.abs((h % 7) - 3.5) > 3.2) {
          r = Math.max(0, r - 18);
          g = Math.max(0, g - 18);
          b = Math.max(0, b - 18);
        }

        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return off;
  }, []);

  const exploredSet = useMemo(() => new Set(hud.exploredLandmarks), [hud.exploredLandmarks]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const halfWorld = WORLD_SIZE / 2;
    const pxPerUnit = (Math.min(w, h) * 0.45 * zoom) / halfWorld;

    const toScreenX = (wx: number) => cx + (wx - pan.x) * pxPerUnit;
    const toScreenY = (wz: number) => cy + (wz - pan.z) * pxPerUnit;

    ctx.fillStyle = '#06192b';
    ctx.fillRect(0, 0, w, h);

    const mapLeft = toScreenX(-halfWorld);
    const mapTop = toScreenY(-halfWorld);
    const mapSize = halfWorld * 2 * pxPerUnit;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(terrainRaster, mapLeft, mapTop, mapSize, mapSize);

    // Highlight explored zones with crisp subtle recon rings
    for (const lm of LANDMARKS) {
      if (!exploredSet.has(lm.name)) continue;
      const sx = toScreenX(lm.x);
      const sy = toScreenY(lm.z);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, 140 * pxPerUnit, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Active exploration radius around player
    ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(toScreenX(hud.playerX), toScreenY(hud.playerZ), 160 * pxPerUnit, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 200m navigation grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let g = -800; g <= 800; g += 200) {
      const gx = toScreenX(g);
      const gy = toScreenY(g);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    for (const ent of hud.minimapEntities) {
      if (ent.kind === 'landmark') continue;
      const sx = toScreenX(ent.x);
      const sy = toScreenY(ent.z);
      if (sx < -12 || sx > w + 12 || sy < -12 || sy > h + 12) continue;

      if (ent.kind === 'building') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.fillRect(sx - 4, sy - 4, 8, 8);
        ctx.strokeRect(sx - 4, sy - 4, 8, 8);
      } else if (ent.kind === 'peer') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'tree') {
        ctx.fillStyle = 'rgba(134, 239, 172, 0.72)';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'rock') {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 3);
        ctx.lineTo(sx + 3, sy);
        ctx.lineTo(sx, sy + 3);
        ctx.lineTo(sx - 3, sy);
        ctx.closePath();
        ctx.fill();
      } else if (ent.kind === 'iron') {
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 3.6);
        ctx.lineTo(sx + 3.4, sy);
        ctx.lineTo(sx, sy + 3.6);
        ctx.lineTo(sx - 3.4, sy);
        ctx.closePath();
        ctx.fill();
      } else if (ent.kind === 'food') {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'zombie' || ent.kind === 'wolf' || ent.kind === 'bear') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Island Landmarks
    ctx.font = 'bold 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const lm of LANDMARKS) {
      const sx = toScreenX(lm.x);
      const sy = toScreenY(lm.z);
      const discovered = exploredSet.has(lm.name);

      ctx.fillStyle = discovered ? '#fbbf24' : 'rgba(203, 213, 225, 0.45)';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, discovered ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const label = discovered ? lm.name : 'Unexplored Area';
      ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
      const tw = ctx.measureText(label).width;
      ctx.fillRect(sx - tw / 2 - 4, sy - 21, tw + 8, 14);
      ctx.fillStyle = discovered ? '#fef3c7' : '#cbd5e1';
      ctx.fillText(label, sx, sy - 10);
    }

    // Player Position & Directional Cone
    const px = toScreenX(hud.playerX);
    const py = toScreenY(hud.playerZ);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-hud.playerYaw);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 28, -Math.PI * 0.5 - 0.42, -Math.PI * 0.5 + 0.42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -9.5);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud, zoom, pan, terrainRaster, exploredSet]);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 pointer-events-auto animate-aaa-fade"
    >
      <div className="w-full max-w-6xl h-full max-h-[92dvh] tactical-panel rounded-2xl flex flex-col overflow-hidden animate-aaa-modal">
        {/* Top Map Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-white/10 bg-slate-950/75">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-bold tracking-wider text-white truncate uppercase">
              ISLAND TACTICAL MAP — {hud.biome}
            </h2>
            <span className="hidden md:inline font-mono-hud text-xs text-slate-400 tabular-nums">
              {WORLD_SIZE}m × {WORLD_SIZE}m · ({Math.round(hud.playerX)}, {Math.round(hud.playerZ)}) · {hud.exploredLandmarks.length}/{LANDMARKS.length} Sectors
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.35).toFixed(2))))}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center text-slate-100 cursor-pointer"
              title="Zoom Out"
              aria-label="Zoom Out"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono-hud font-bold text-amber-300 tabular-nums w-11 text-center">
              {zoom.toFixed(1)}x
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(4.5, Number((z + 0.35).toFixed(2))))}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center text-slate-100 cursor-pointer"
              title="Zoom In"
              aria-label="Zoom In"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setPan({ x: hud.playerX, z: hud.playerZ });
                setZoom(1.85);
              }}
              className="h-8 px-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 flex items-center gap-1 text-xs font-bold text-sky-200 cursor-pointer"
              title="Center on Player"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Center</span>
            </button>
            <button
              onClick={onClose}
              className="h-8 px-2.5 rounded-lg bg-rose-900/80 hover:bg-rose-800 border border-rose-500/60 flex items-center gap-1 text-xs font-bold text-white cursor-pointer"
              title="Close Map (M / Esc)"
              aria-label="Close Map"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">CLOSE</span>
            </button>
          </div>
        </div>

        {/* Drag-Pan + Scroll-Zoom Canvas */}
        <div
          className="relative flex-1 min-h-0 bg-[#041322]"
          onWheel={(e) => {
            const delta = e.deltaY < 0 ? 0.25 : -0.25;
            setZoom((z) => Math.max(0.85, Math.min(4.5, Number((z + delta).toFixed(2)))));
          }}
        >
          <canvas
            ref={canvasRef}
            width={920}
            height={580}
            onPointerDown={(e) => {
              e.stopPropagation();
              dragRef.current = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragRef.current || dragRef.current.id !== e.pointerId) return;
              const canvas = canvasRef.current;
              if (!canvas) return;
              const rect = canvas.getBoundingClientRect();
              const halfWorld = WORLD_SIZE / 2;
              const worldUnitsPerPx = halfWorld / (Math.min(rect.width, rect.height) * 0.45 * zoom);
              const dx = e.clientX - dragRef.current.lastX;
              const dy = e.clientY - dragRef.current.lastY;
              dragRef.current.lastX = e.clientX;
              dragRef.current.lastY = e.clientY;
              setPan((prev) => ({
                x: Math.max(-halfWorld, Math.min(halfWorld, prev.x - dx * worldUnitsPerPx)),
                z: Math.max(-halfWorld, Math.min(halfWorld, prev.z - dy * worldUnitsPerPx)),
              }));
            }}
            onPointerUp={(e) => {
              if (dragRef.current?.id === e.pointerId) dragRef.current = null;
            }}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
            className="w-full h-full object-contain touch-none cursor-grab active:cursor-grabbing"
          />

          <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-slate-950/75 border border-white/15 text-[10px] font-mono-hud font-bold text-amber-300 pointer-events-none">
            N ↑
          </div>
        </div>

        {/* Legend */}
        <div className="px-3 sm:px-5 py-2 border-t border-white/10 bg-slate-950/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-white border border-slate-700 inline-block" /> Player
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3 text-amber-400" /> Explored Landmark
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-sky-400 inline-block" /> Base
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-300 inline-block" /> Trees
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rotate-45 bg-blue-400 inline-block" /> Iron
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" /> Hostile
            </span>
          </div>
          <span className="text-[10px] font-mono-hud text-slate-400">Drag map to pan · Scroll / +/- to zoom</span>
        </div>
      </div>
    </div>
  );
};
