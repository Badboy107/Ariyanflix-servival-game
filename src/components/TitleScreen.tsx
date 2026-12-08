import React, { useEffect } from 'react';
import { Compass, Play, Power, RotateCcw, Settings, Shield, UserCheck, Users } from 'lucide-react';
import { getUiStrings } from '../game/i18n';
import { CharacterProfile, LanguageCode, MultiplayerSessionConfig } from '../game/types';

interface TitleScreenProps {
  hasSave: boolean;
  language: LanguageCode;
  character: CharacterProfile;
  coopSession: MultiplayerSessionConfig;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenMultiplayer: () => void;
  onOpenCharacter: () => void;
  onOpenSettings: () => void;
  onExit: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSave,
  language,
  character,
  coopSession,
  onNewGame,
  onContinue,
  onOpenMultiplayer,
  onOpenCharacter,
  onOpenSettings,
  onExit,
}) => {
  const t = getUiStrings(language);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (hasSave) onContinue();
        else onNewGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasSave, onContinue, onNewGame]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between hud-safe-inset px-4 py-3 sm:px-8 sm:py-4 md:px-12 md:py-8 pointer-events-none bg-gradient-to-r from-[#040910]/90 via-[#040910]/42 to-transparent animate-aaa-fade overflow-y-auto">
      {/* Top Bar: Subtle Expedition Tag + Survivor Callsign */}
      <div className="flex items-center justify-between gap-3 pointer-events-auto shrink-0">
        <div className="flex items-center gap-2 text-[10px] sm:text-xs font-mono-hud tracking-[0.2em] text-amber-300/90 uppercase hud-text-shadow truncate">
          <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">SECTOR 404 // TROPICAL SURVIVAL</span>
        </div>

        <button
          onClick={onOpenCharacter}
          className="flex items-center gap-2 px-3 py-1 rounded-full bg-black/45 hover:bg-black/65 border border-white/15 text-xs font-semibold text-white cursor-pointer transition shrink-0"
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/60"
            style={{ backgroundColor: character.outfitColor }}
          />
          <span className="font-display tracking-wider text-amber-300">{character.name || 'ARIYAN'}</span>
          {coopSession.active && (
            <span className="px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-[9px] text-sky-200 font-bold">
              {coopSession.roomCode}
            </span>
          )}
        </button>
      </div>

      {/* Left-Docked AAA Main Menu Column */}
      <div className="my-auto py-2 max-w-md w-full flex flex-col gap-2.5 sm:gap-3.5 pointer-events-auto">
        {/* Stylized AAA Game Logo Lockup */}
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="h-[2px] w-6 bg-amber-400 rounded-full" />
            <span className="font-mono-hud text-[10px] sm:text-[11px] font-bold tracking-[0.24em] text-sky-300 uppercase hud-text-shadow">
              OPEN-WORLD 3D EDITION
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-bold tracking-wider leading-none text-white hud-text-shadow">
            ARIYAN{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400">
              SURVIVAL
            </span>{' '}
            <span className="text-sky-300">3D</span>
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-300/95 max-w-sm leading-snug hud-text-shadow hidden md:block">
            Survive the untamed island, fortify timber bases, hunt wild predators, and restore Signal Peak&apos;s rescue beacon.
          </p>
        </div>

        {/* 6 Functional Tactical Menu Actions (2x3 compact grid on phones/short landscape, vertical column on tall screens) */}
        <nav
          className="grid grid-cols-2 md:flex md:flex-col [@media(max-height:500px)]:grid [@media(max-height:500px)]:grid-cols-2 gap-1.5 sm:gap-2 max-w-md md:max-w-xs [@media(max-height:500px)]:max-w-md"
          aria-label="Main Menu"
        >
          <button
            onClick={onNewGame}
            className="group flex items-center justify-between px-3 sm:px-4 py-2 sm:py-2.5 md:py-3 rounded-lg bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 active:scale-[0.99] text-slate-950 font-display font-bold text-xs sm:text-sm md:text-base tracking-wider shadow-lg shadow-amber-500/20 transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {hasSave ? <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" /> : <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" />}
              <span className="truncate">{t.newGame}</span>
            </span>
            <span className="text-[10px] font-mono-hud opacity-70 hidden md:inline [@media(max-height:500px)]:hidden">DEPLOY</span>
          </button>

          <button
            disabled={!hasSave}
            onClick={onContinue}
            className={`flex items-center justify-between px-3 sm:px-4 py-2 sm:py-2.5 md:py-3 rounded-lg border font-display font-bold text-xs sm:text-sm md:text-base tracking-wider transition ${
              hasSave
                ? 'bg-slate-900/80 hover:bg-slate-800/90 border-amber-400/55 text-white cursor-pointer backdrop-blur-md shadow-lg'
                : 'bg-slate-950/55 border-white/10 text-slate-500 cursor-not-allowed backdrop-blur-sm'
            }`}
          >
            <span className="flex items-center gap-2">
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current text-amber-400 shrink-0" />
              <span className="truncate">{t.continueGame}</span>
            </span>
            <span className="text-[10px] font-mono-hud text-amber-300/80 hidden md:inline [@media(max-height:500px)]:hidden">
              {hasSave ? 'RESUME' : 'NO SAVE'}
            </span>
          </button>

          <button
            onClick={onOpenMultiplayer}
            className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-slate-900/75 hover:bg-slate-800/90 border border-white/15 hover:border-sky-400/50 text-slate-100 font-display font-bold text-xs sm:text-sm tracking-wider backdrop-blur-md transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate">{t.multiplayer}</span>
            </span>
            <span className="text-[10px] font-mono-hud text-sky-300/90 hidden md:inline [@media(max-height:500px)]:hidden">
              {coopSession.active ? 'ACTIVE' : 'CO-OP'}
            </span>
          </button>

          <button
            onClick={onOpenCharacter}
            className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-slate-900/75 hover:bg-slate-800/90 border border-white/15 hover:border-emerald-400/50 text-slate-100 font-display font-bold text-xs sm:text-sm tracking-wider backdrop-blur-md transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate">{t.character}</span>
            </span>
            <span className="text-[10px] font-mono-hud text-emerald-300/80 hidden md:inline [@media(max-height:500px)]:hidden uppercase">
              {character.roleClass}
            </span>
          </button>

          <button
            onClick={onOpenSettings}
            className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-slate-900/75 hover:bg-slate-800/90 border border-white/15 hover:border-amber-400/50 text-slate-100 font-display font-bold text-xs sm:text-sm tracking-wider backdrop-blur-md transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">{t.settings}</span>
            </span>
            <span className="text-[10px] font-mono-hud text-slate-400 hidden md:inline [@media(max-height:500px)]:hidden">SYSTEM</span>
          </button>

          <button
            onClick={onExit}
            className="flex items-center justify-between px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 border border-rose-500/35 text-rose-100 font-display font-bold text-xs sm:text-sm tracking-wider backdrop-blur-md transition cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Power className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="truncate">{t.exit}</span>
            </span>
          </button>
        </nav>
      </div>

      {/* Bottom Status & Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-xs text-slate-300/85 font-medium tracking-wide hud-text-shadow shrink-0">
        <span className="flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-amber-400" />
          2000m × 2000m Tropical Island · Dynamic Weather &amp; Base Building
        </span>
        <span className="hidden md:inline font-mono-hud text-[11px] text-slate-300/80">
          WASD Move · Mouse Look · Click Attack · E Interact · I Inventory · K Crafting · M Map
        </span>
      </div>
    </div>
  );
};
