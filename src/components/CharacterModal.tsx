import React, { useState } from 'react';
import { Check, Shield, UserCheck, X } from 'lucide-react';
import { CharacterProfile } from '../game/types';

interface CharacterModalProps {
  profile: CharacterProfile;
  onSave: (next: CharacterProfile) => void;
  onClose: () => void;
}

const OUTFIT_PRESETS = [
  { label: 'Ranger Olive', outfit: '#2f5a47', vest: '#334155', accent: '#d97706' },
  { label: 'Tactical Navy', outfit: '#1e3a5f', vest: '#1e293b', accent: '#38bdf8' },
  { label: 'Desert Khaki', outfit: '#8c6d46', vest: '#44403c', accent: '#f59e0b' },
  { label: 'Crimson Recon', outfit: '#6e242a', vest: '#27272a', accent: '#fb7185' },
  { label: 'Obsidian Spec', outfit: '#1f2937', vest: '#0f172a', accent: '#34d399' },
  { label: 'Alpine Frost', outfit: '#64748b', vest: '#334155', accent: '#e2e8f0' },
];

const SKIN_TONES = [
  { label: 'Fair', color: '#f4c8a8' },
  { label: 'Warm', color: '#dfa67b' },
  { label: 'Olive', color: '#c4875d' },
  { label: 'Deep', color: '#7d4e35' },
];

const ROLE_CLASSES: { id: CharacterProfile['roleClass']; title: string; detail: string }[] = [
  { id: 'ranger', title: 'Island Ranger', detail: 'Balanced fieldcraft, timber harvesting & long-range bow mastery.' },
  { id: 'commando', title: 'Blackwater Recon', detail: 'Tactical firearm handling & reinforced combat plate styling.' },
  { id: 'scout', title: 'Pathfinder Scout', detail: 'High-visibility survival pack built for swift ridge traversal.' },
  { id: 'medic', title: 'Field Medic', detail: 'Emergency trauma kit specialist with high-contrast field markings.' },
];

export const CharacterModal: React.FC<CharacterModalProps> = ({ profile, onSave, onClose }) => {
  const [draft, setDraft] = useState<CharacterProfile>({ ...profile });

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 animate-aaa-fade"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-2xl tactical-panel rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-aaa-modal">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-950/70 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wider text-white">
                SURVIVOR LOADOUT &amp; APPEARANCE
              </h2>
              <p className="text-[11px] text-slate-400">
                Customize your 3D survivor gear and callsign. Applied live in-world.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close Character Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto survival-scroll grid grid-cols-1 md:grid-cols-5 gap-4">
          {/* Live SVG Tactical Silhouette Preview */}
          <div className="md:col-span-2 bg-slate-950/75 border border-white/10 rounded-xl p-4 flex flex-col items-center justify-between gap-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400/90">
              UNIT PREVIEW
            </div>
            <svg viewBox="0 0 140 190" className="w-32 h-44 drop-shadow-xl" aria-label="Survivor Preview">
              <defs>
                <radialGradient id="charHalo" cx="50%" cy="55%" r="50%">
                  <stop offset="0%" stopColor={draft.accentColor} stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#000" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="70" cy="95" r="65" fill="url(#charHalo)" />
              {/* Backpack */}
              <rect x="34" y="64" width="72" height="58" rx="10" fill={draft.vestColor} stroke={draft.accentColor} strokeWidth="2.5" />
              {/* Shoulders & Torso */}
              <path d="M36 68 Q70 54 104 68 L98 128 L42 128 Z" fill={draft.outfitColor} />
              {/* Tactical Vest */}
              <rect x="48" y="66" width="44" height="52" rx="6" fill={draft.vestColor} />
              <rect x="53" y="88" width="34" height="14" rx="3" fill={draft.accentColor} />
              {/* Arms */}
              <rect x="26" y="70" width="14" height="48" rx="6" fill={draft.outfitColor} />
              <rect x="100" y="70" width="14" height="48" rx="6" fill={draft.outfitColor} />
              <circle cx="33" cy="122" r="6" fill={draft.skinColor} />
              <circle cx="107" cy="122" r="6" fill={draft.skinColor} />
              {/* Legs */}
              <rect x="46" y="128" width="19" height="46" rx="6" fill="#3a332b" />
              <rect x="75" y="128" width="19" height="46" rx="6" fill="#3a332b" />
              {/* Head & Tactical Cap */}
              <circle cx="70" cy="40" r="17" fill={draft.skinColor} />
              <path d="M52 34 Q70 15 88 34 Z" fill={draft.outfitColor} />
              <rect x="52" y="32" width="36" height="6" rx="2" fill={draft.accentColor} />
            </svg>
            <div className="text-center">
              <div className="font-display font-bold text-white tracking-wider text-base">
                {draft.name || 'ARIYAN'}
              </div>
              <div className="text-[11px] uppercase tracking-widest text-amber-300 font-semibold">
                {ROLE_CLASSES.find((r) => r.id === draft.roleClass)?.title}
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="md:col-span-3 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Survivor Callsign
              </span>
              <input
                type="text"
                maxLength={16}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value.toUpperCase() })}
                placeholder="ARIYAN"
                className="w-full px-3 py-2 rounded-lg bg-slate-950/90 border border-white/15 focus:border-amber-400 outline-none text-sm font-bold text-white tracking-wider"
              />
            </label>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Division Specialization
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ROLE_CLASSES.map((role) => {
                  const active = draft.roleClass === role.id;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, roleClass: role.id })}
                      className={`text-left p-2.5 rounded-lg border transition cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-slate-950/70 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Shield className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                        {role.title}
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 line-clamp-2">{role.detail}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Uniform Camo &amp; Gear Accent
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {OUTFIT_PRESETS.map((p) => {
                  const active = draft.outfitColor === p.outfit;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          outfitColor: p.outfit,
                          vestColor: p.vest,
                          accentColor: p.accent,
                        })
                      }
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-slate-950/70 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                        style={{ backgroundColor: p.outfit }}
                      />
                      <span className="truncate">{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Skin Tone
              </div>
              <div className="flex gap-2">
                {SKIN_TONES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => setDraft({ ...draft, skinColor: s.color })}
                    className={`flex-1 py-1.5 rounded-lg border flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer ${
                      draft.skinColor === s.color
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-slate-950/70 border-white/10 text-slate-300'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/40"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 sm:px-5 py-3 bg-slate-950/80 border-t border-white/10 flex items-center justify-end gap-2.5 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
          >
            CANCEL
          </button>
          <button
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" /> SAVE LOADOUT
          </button>
        </div>
      </div>
    </div>
  );
};
