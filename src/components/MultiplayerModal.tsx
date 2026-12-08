import React, { useState } from 'react';
import { Copy, Play, Radio, ShieldCheck, Users, X } from 'lucide-react';
import { MultiplayerSessionConfig } from '../game/types';

interface MultiplayerModalProps {
  session: MultiplayerSessionConfig;
  playerName: string;
  onStartSession: (config: MultiplayerSessionConfig) => void;
  onDisconnect: () => void;
  onClose: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  session,
  playerName,
  onStartSession,
  onDisconnect,
  onClose,
}) => {
  const [roomCode, setRoomCode] = useState(session.roomCode || 'ISLAND-404');
  const [copied, setCopied] = useState(false);

  const cleanCode = roomCode.trim().toUpperCase() || 'ISLAND-404';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 animate-aaa-fade"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-lg tactical-panel rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-aaa-modal">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-slate-950/75 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wider text-white">
                CO-OP ISLAND MULTIPLAYER
              </h2>
              <p className="text-[11px] text-slate-400">
                Real-time survivor beacon sync across browser tabs &amp; local sessions.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close Multiplayer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 flex flex-col gap-4 overflow-y-auto survival-scroll">
          <div className="flex items-center justify-between gap-3 bg-slate-950/75 border border-white/10 rounded-xl px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <Radio className={`w-4 h-4 ${session.active ? 'text-emerald-400 animate-aaa-pulse' : 'text-amber-400'}`} />
              <div>
                <div className="text-xs font-bold text-white">
                  {session.active ? `CONNECTED TO ${session.roomCode}` : 'READY FOR CO-OP DEPLOYMENT'}
                </div>
                <div className="text-[11px] text-slate-400">
                  Callsign: <span className="text-amber-300 font-semibold">{playerName || 'ARIYAN'}</span>
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider border ${
                session.active
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                  : 'bg-slate-900 border-white/10 text-slate-400'
              }`}
            >
              {session.active ? 'ONLINE' : 'STANDBY'}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Island Squad Room Code
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={14}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="ISLAND-404"
                className="flex-1 px-3 py-2.5 rounded-lg bg-slate-950/90 border border-white/15 focus:border-sky-400 outline-none font-mono-hud text-sm font-bold text-sky-300 tracking-widest"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-sky-400" />
                {copied ? 'COPIED' : 'COPY'}
              </button>
            </div>
          </div>

          <div className="bg-sky-950/25 border border-sky-500/25 rounded-xl p-3 text-xs text-slate-300 leading-relaxed flex gap-2.5">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <span>
              Open a second window or tab with the same room code to see your squadmate moving in real time inside the 3D island and on the tactical radar.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              onClick={() => onStartSession({ active: true, roomCode: cleanCode, mode: 'host' })}
              className="py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              HOST SQUAD ISLAND
            </button>
            <button
              onClick={() => onStartSession({ active: true, roomCode: cleanCode, mode: 'join' })}
              className="py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <Users className="w-4 h-4" />
              JOIN ROOM {cleanCode}
            </button>
          </div>

          {session.active && (
            <button
              onClick={onDisconnect}
              className="w-full py-2.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/50 text-rose-200 text-xs font-bold tracking-wider cursor-pointer"
            >
              DISCONNECT CO-OP SESSION
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
