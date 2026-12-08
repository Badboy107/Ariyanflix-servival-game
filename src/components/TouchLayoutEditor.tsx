import React, { useRef, useState } from 'react';
import { Check, Crosshair, Move, RotateCcw, Sliders, X } from 'lucide-react';
import { createTouchPresetPositions } from '../game/storage';
import { ControllerSettings, TouchControlKey, TouchLayoutPreset } from '../game/types';

interface TouchLayoutEditorProps {
  controls: ControllerSettings;
  onSave: (next: ControllerSettings) => void;
  onCancel: () => void;
}

const CONTROL_LABELS: Record<TouchControlKey, string> = {
  joystick: 'Move Joystick',
  attackCluster: 'Combat (ATK/JUMP/DUCK/RUN)',
  utilityCluster: 'Utility (USE/SWAP/AIM/RLD)',
  contextCluster: 'Context (CHOP/MINE/GET/EAT)',
  hotbar: 'Weapon Hotbar (1–6)',
  menuTabs: 'Menu Bar (BAG/CRAFT/BUILD)',
};

const PRESETS: { id: TouchLayoutPreset; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'claw', label: 'Claw' },
  { id: 'left_handed', label: 'Left-Hand' },
  { id: 'compact', label: 'Compact' },
];

export const TouchLayoutEditor: React.FC<TouchLayoutEditorProps> = ({ controls, onSave, onCancel }) => {
  const [draft, setDraft] = useState<ControllerSettings>(() => ({
    ...controls,
    touchPositions: {
      joystick: { ...controls.touchPositions.joystick },
      attackCluster: { ...controls.touchPositions.attackCluster },
      utilityCluster: { ...controls.touchPositions.utilityCluster },
      contextCluster: { ...controls.touchPositions.contextCluster },
      hotbar: { ...controls.touchPositions.hotbar },
      menuTabs: { ...controls.touchPositions.menuTabs },
    },
    keyBindings: { ...controls.keyBindings },
  }));
  const [selected, setSelected] = useState<TouchControlKey>('attackCluster');

  const dragState = useRef<{
    key: TouchControlKey;
    pointerId: number;
    startX: number;
    startY: number;
    origDx: number;
    origDy: number;
  } | null>(null);

  const startDrag = (key: TouchControlKey, e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    setSelected(key);
    const cur = draft.touchPositions[key];
    dragState.current = {
      key,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origDx: cur.dx,
      origDy: cur.dy,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMoveDrag = (e: React.PointerEvent<HTMLElement>) => {
    const ds = dragState.current;
    if (!ds || ds.pointerId !== e.pointerId) return;
    const dx = Math.max(-220, Math.min(220, Math.round(ds.origDx + (e.clientX - ds.startX))));
    const dy = Math.max(-240, Math.min(100, Math.round(ds.origDy + (e.clientY - ds.startY))));
    setDraft((prev) => ({
      ...prev,
      touchPreset: 'custom',
      touchPositions: {
        ...prev.touchPositions,
        [ds.key]: { ...prev.touchPositions[ds.key], dx, dy },
      },
    }));
  };

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (dragState.current?.pointerId === e.pointerId) {
      dragState.current = null;
    }
  };

  const applyPreset = (preset: TouchLayoutPreset) => {
    setDraft((prev) => ({
      ...prev,
      touchPreset: preset,
      touchPositions: createTouchPresetPositions(preset),
    }));
  };

  const selPos = draft.touchPositions[selected];
  const isLeftHanded = draft.touchPreset === 'left_handed';

  const zoneStyle = (key: TouchControlKey): React.CSSProperties => {
    const pos = draft.touchPositions[key];
    return {
      transform: `translate(${pos.dx}px, ${pos.dy}px) scale(${pos.scale})`,
      opacity: draft.touchOpacity,
      touchAction: 'none',
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col justify-between hud-safe-inset select-none overflow-hidden"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Subtle Alignment Grid Background */}
      <div
        className="fixed inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.35) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Top Inspector & Action Bar */}
      <div className="relative z-20 mx-auto w-full max-w-2xl bg-slate-900/95 border border-slate-700 rounded-xl p-2.5 sm:p-3 shadow-2xl flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Move className="w-4 h-4 text-amber-400" />
            <span className="text-xs sm:text-sm font-bold text-slate-100">TOUCH LAYOUT CUSTOMIZER</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => applyPreset('default')}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
            <button
              onClick={onCancel}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" /> Cancel
            </button>
            <button
              onClick={() => onSave(draft)}
              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-[11px] font-bold text-slate-950 flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Save Layout
            </button>
          </div>
        </div>

        {/* Presets Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">Presets:</span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p.id)}
              className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                draft.touchPreset === p.id
                  ? 'bg-amber-500 border-amber-400 text-slate-950'
                  : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              {p.label}
            </button>
          ))}
          <span className="text-[10px] text-amber-300 ml-auto font-semibold">
            Selected: {CONTROL_LABELS[selected]} ({selPos.dx}, {selPos.dy})
          </span>
        </div>

        {/* Size & Opacity Controls for Selected Group */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-slate-950/80 rounded-lg px-2.5 py-1.5 border border-slate-800">
          <label className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="text-slate-300 w-24 shrink-0">Zone Size</span>
            <input
              type="range"
              min={0.7}
              max={1.45}
              step={0.05}
              value={selPos.scale}
              onChange={(e) => {
                const scale = parseFloat(e.target.value);
                setDraft((prev) => ({
                  ...prev,
                  touchPreset: 'custom',
                  touchPositions: {
                    ...prev.touchPositions,
                    [selected]: { ...prev.touchPositions[selected], scale },
                  },
                }));
              }}
              className="flex-1 accent-amber-500"
            />
            <span className="w-9 text-right tabular-nums text-amber-300 font-bold">{selPos.scale.toFixed(2)}x</span>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-slate-300 w-24 shrink-0">HUD Opacity</span>
            <input
              type="range"
              min={0.35}
              max={1.0}
              step={0.05}
              value={draft.touchOpacity}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, touchOpacity: parseFloat(e.target.value) }))
              }
              className="flex-1 accent-sky-400"
            />
            <span className="w-9 text-right tabular-nums text-sky-300 font-bold">
              {Math.round(draft.touchOpacity * 100)}%
            </span>
          </label>
        </div>
      </div>

      {/* Center Instruction */}
      <div className="relative z-10 self-center text-center px-3 py-1 rounded-full bg-slate-900/70 border border-slate-700 text-[11px] text-slate-300 pointer-events-none">
        Tap &amp; drag any control box below to customize your layout
      </div>

      {/* Bottom Interactive Preview Area */}
      <div className="relative z-20 flex flex-col gap-1.5 shrink-0">
        {/* Portrait Stacked Hotbar & Menu Circles */}
        <div className="sm:hidden self-center flex flex-col items-center gap-1.5">
          <div
            onPointerDown={(e) => startDrag('hotbar', e)}
            onPointerMove={onMoveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={zoneStyle('hotbar')}
            className={`px-2 py-1 rounded-xl border-2 cursor-grab active:cursor-grabbing flex items-center gap-1 bg-black/50 ${
              selected === 'hotbar' ? 'border-amber-400' : 'border-white/30'
            }`}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="w-7 h-7 rounded bg-slate-900/80 border border-white/25 flex items-center justify-center text-[10px] font-bold text-slate-200">
                {n}
              </div>
            ))}
          </div>

          <div
            onPointerDown={(e) => startDrag('menuTabs', e)}
            onPointerMove={onMoveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={zoneStyle('menuTabs')}
            className={`px-2 py-1 rounded-full border-2 cursor-grab active:cursor-grabbing flex items-center gap-2 bg-black/55 text-[9px] font-bold text-white ${
              selected === 'menuTabs' ? 'border-amber-400' : 'border-white/30'
            }`}
          >
            <span className="w-8 h-8 rounded-full border border-white/60 bg-slate-900/80 flex items-center justify-center">BAG</span>
            <span className="w-8 h-8 rounded-full border border-amber-300/70 bg-slate-900/80 text-amber-300 flex items-center justify-center">CRFT</span>
            <span className="w-8 h-8 rounded-full border border-sky-300/70 bg-slate-900/80 text-sky-300 flex items-center justify-center">BLD</span>
          </div>
        </div>

        <div className={`flex items-end justify-between gap-2 w-full ${isLeftHanded ? 'flex-row-reverse' : ''}`}>
          {/* Joystick Preview */}
          <div
            onPointerDown={(e) => startDrag('joystick', e)}
            onPointerMove={onMoveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={zoneStyle('joystick')}
            className={`w-24 h-24 rounded-full border-2 cursor-grab active:cursor-grabbing bg-black/35 flex items-center justify-center relative shrink-0 ${
              selected === 'joystick' ? 'border-amber-400' : 'border-white/40'
            }`}
          >
            <div className="w-10 h-10 rounded-full bg-amber-400/85 border-2 border-white flex items-center justify-center text-[9px] font-black text-slate-950">
              MOVE
            </div>
          </div>

          {/* Landscape / Tablet / Desktop Center Menu Circles + Inline Hotbar */}
          <div className="hidden sm:flex items-center gap-2 mx-auto">
            <div
              onPointerDown={(e) => startDrag('menuTabs', e)}
              onPointerMove={onMoveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={zoneStyle('menuTabs')}
              className={`px-2 py-1 rounded-full border-2 cursor-grab active:cursor-grabbing flex items-center gap-1.5 bg-black/55 text-[9px] font-bold text-white ${
                selected === 'menuTabs' ? 'border-amber-400' : 'border-white/30'
              }`}
            >
              <span className="w-8 h-8 rounded-full border border-white/60 bg-slate-900/80 flex items-center justify-center">BAG</span>
              <span className="w-8 h-8 rounded-full border border-amber-300/70 bg-slate-900/80 text-amber-300 flex items-center justify-center">CRFT</span>
              <span className="w-8 h-8 rounded-full border border-sky-300/70 bg-slate-900/80 text-sky-300 flex items-center justify-center">BLD</span>
            </div>

            <div
              onPointerDown={(e) => startDrag('hotbar', e)}
              onPointerMove={onMoveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={zoneStyle('hotbar')}
              className={`px-2 py-1 rounded-xl border-2 cursor-grab active:cursor-grabbing flex items-center gap-1 bg-black/50 ${
                selected === 'hotbar' ? 'border-amber-400' : 'border-white/30'
              }`}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="w-8 h-8 rounded bg-slate-900/80 border border-white/25 flex items-center justify-center text-[10px] font-bold text-slate-200">
                  {n}
                </div>
              ))}
            </div>
          </div>

          {/* Right Action Clusters */}
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div
              onPointerDown={(e) => startDrag('contextCluster', e)}
              onPointerMove={onMoveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={zoneStyle('contextCluster')}
              className={`px-2 py-1 rounded-full border-2 cursor-grab active:cursor-grabbing bg-black/45 flex items-center gap-1 text-[9px] font-bold text-white ${
                selected === 'contextCluster' ? 'border-amber-400' : 'border-white/30'
              }`}
            >
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500/90 text-slate-950">CHOP</span>
              <span className="px-1.5 py-0.5 rounded-full bg-sky-500/90">MINE</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/90">GET</span>
            </div>

            <div
              onPointerDown={(e) => startDrag('utilityCluster', e)}
              onPointerMove={onMoveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={zoneStyle('utilityCluster')}
              className={`p-1 rounded-full border-2 cursor-grab active:cursor-grabbing bg-black/45 flex items-center gap-1 text-[9px] font-bold text-white ${
                selected === 'utilityCluster' ? 'border-amber-400' : 'border-white/30'
              }`}
            >
              <span className="px-2 py-1.5 rounded-full bg-slate-800">USE</span>
              <span className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center">SWAP</span>
              <span className="w-8 h-8 rounded-full bg-sky-800 flex items-center justify-center">AIM</span>
              <span className="w-8 h-8 rounded-full bg-amber-700 flex items-center justify-center">RLD</span>
            </div>

            <div
              onPointerDown={(e) => startDrag('attackCluster', e)}
              onPointerMove={onMoveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={zoneStyle('attackCluster')}
              className={`p-1 rounded-2xl border-2 cursor-grab active:cursor-grabbing bg-black/45 grid grid-cols-4 gap-1 items-center text-[9px] font-bold ${
                selected === 'attackCluster' ? 'border-amber-400' : 'border-white/30'
              }`}
            >
              <span className="w-9 h-9 rounded-full bg-slate-800 text-emerald-300 flex items-center justify-center">RUN</span>
              <span className="w-9 h-9 rounded-full bg-slate-800 text-white flex items-center justify-center">DUCK</span>
              <span className="w-9 h-9 rounded-full bg-slate-800 text-sky-300 flex items-center justify-center">JUMP</span>
              <span className="w-10 h-10 rounded-full bg-rose-600 text-white flex items-center justify-center">
                <Crosshair className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
