import React from 'react';
import { Award, Home, Play, Power, RotateCcw, Save, Settings, Skull } from 'lucide-react';
import { getUiStrings } from '../game/i18n';
import { LanguageCode } from '../game/types';

export const PauseOverlay: React.FC<{
  language?: LanguageCode;
  onResume: () => void;
  onSave: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}> = ({ language = 'en', onResume, onSave, onOpenSettings, onMainMenu }) => {
  const t = getUiStrings(language);
  return (
    <div className="fixed inset-0 z-30 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 animate-aaa-fade">
      <div className="w-full max-w-sm tactical-panel rounded-2xl p-6 flex flex-col gap-3 animate-aaa-modal">
        <h2 className="font-display text-xl font-bold tracking-wider text-white text-center mb-1 uppercase">
          {t.paused}
        </h2>
        <button
          onClick={onResume}
          className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold tracking-wider flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" /> {t.resume}
        </button>
        <button
          onClick={onSave}
          className="w-full py-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white font-display font-bold tracking-wider flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" /> {t.saveProgress}
        </button>
        <button
          onClick={onOpenSettings}
          className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-100 font-display font-bold tracking-wider flex items-center justify-center gap-2 cursor-pointer"
        >
          <Settings className="w-4 h-4 text-amber-300" /> {t.settings}
        </button>
        <button
          onClick={onMainMenu}
          className="w-full py-3 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/10 text-slate-300 font-display font-bold tracking-wider flex items-center justify-center gap-2 cursor-pointer"
        >
          <Home className="w-4 h-4" /> {t.mainMenu}
        </button>
      </div>
    </div>
  );
};

export const ExitOverlay: React.FC<{
  onReturnToMenu: () => void;
}> = ({ onReturnToMenu }) => (
  <div className="fixed inset-0 z-50 bg-[#04080e]/95 backdrop-blur-lg flex items-center justify-center p-4 animate-aaa-fade">
    <div className="w-full max-w-sm tactical-panel rounded-2xl p-6 text-center flex flex-col items-center gap-4 animate-aaa-modal">
      <div className="w-12 h-12 rounded-full bg-rose-950/80 border border-rose-500/50 flex items-center justify-center">
        <Power className="w-6 h-6 text-rose-400" />
      </div>
      <div>
        <h2 className="font-display text-xl font-bold tracking-wider text-white">SESSION STANDBY</h2>
        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
          Your island progress is safely stored locally. You can close this window or return to ARIYAN SURVIVAL 3D anytime.
        </p>
      </div>
      <button
        onClick={onReturnToMenu}
        className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold tracking-wider cursor-pointer"
      >
        RETURN TO MAIN MENU
      </button>
    </div>
  </div>
);

export const DeathVictoryModal: React.FC<{
  mode: 'dead' | 'victory';
  dayCount: number;
  kills: number;
  hasSave: boolean;
  onRestart: () => void;
  onLoadSave: () => void;
  onMainMenu: () => void;
}> = ({ mode, dayCount, kills, hasSave, onRestart, onLoadSave, onMainMenu }) => {
  const isVictory = mode === 'victory';
  return (
    <div className="fixed inset-0 z-30 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-aaa-fade">
      <div className="w-full max-w-md tactical-panel rounded-2xl p-6 text-center flex flex-col gap-4 animate-aaa-modal">
        <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center bg-slate-950 border border-white/15">
          {isVictory ? <Award className="w-8 h-8 text-amber-400" /> : <Skull className="w-8 h-8 text-rose-500" />}
        </div>
        <div>
          <h2 className={`font-display text-2xl font-bold tracking-wider ${isVictory ? 'text-amber-400' : 'text-rose-400'}`}>
            {isVictory ? 'RESCUE BEACON ACTIVATED!' : 'YOU PERISHED ON THE ISLAND'}
          </h2>
          <p className="text-sm text-slate-300 mt-2 leading-relaxed">
            {isVictory
              ? 'You unlocked Blackwater’s secrets, repaired the Signal Peak transmitter, and signaled a coastal rescue chopper!'
              : 'Hunger, thirst, cold, or the island’s dangers claimed another survivor.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-slate-950/75 border border-white/10 rounded-xl p-3 text-xs">
          <div>
            <div className="text-slate-400">DAYS SURVIVED</div>
            <div className="text-lg font-mono-hud font-bold text-white tabular-nums">{dayCount}</div>
          </div>
          <div>
            <div className="text-slate-400">HOSTILES DEFEATED</div>
            <div className="text-lg font-mono-hud font-bold text-white tabular-nums">{kills}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {!isVictory && hasSave && (
            <button
              onClick={onLoadSave}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold tracking-wider cursor-pointer"
            >
              LOAD LAST SAVE
            </button>
          )}
          <button
            onClick={onRestart}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-display font-bold tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> START NEW SURVIVAL
          </button>
          <button
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-semibold cursor-pointer"
          >
            RETURN TO MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};
