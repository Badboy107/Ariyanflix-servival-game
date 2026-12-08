import React, { useEffect, useState } from 'react';
import { Gamepad2, Globe, Keyboard, Monitor, Move, RotateCcw, Settings, Volume2, X } from 'lucide-react';
import { getUiStrings } from '../game/i18n';
import { createTouchPresetPositions, DEFAULT_KEY_BINDINGS, DEFAULT_SETTINGS } from '../game/storage';
import {
  GameSettings,
  GraphicsQuality,
  KeyBindAction,
  LanguageCode,
  ShadowQuality,
  TargetFpsMode,
  TextureQuality,
  TouchControlsMode,
  TouchLayoutPreset,
} from '../game/types';
import { TouchLayoutEditor } from './TouchLayoutEditor';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

type SettingsTab = 'graphics' | 'audio' | 'controller' | 'keybinds';

const ACTION_LABELS: { action: KeyBindAction; label: string }[] = [
  { action: 'moveForward', label: 'Move Forward' },
  { action: 'moveBackward', label: 'Move Backward' },
  { action: 'moveLeft', label: 'Strafe Left' },
  { action: 'moveRight', label: 'Strafe Right' },
  { action: 'jump', label: 'Jump' },
  { action: 'sprint', label: 'Sprint' },
  { action: 'crouch', label: 'Crouch' },
  { action: 'interact', label: 'Interact / Loot' },
  { action: 'reload', label: 'Reload Weapon' },
  { action: 'aim', label: 'Aim Zoom (ADS)' },
  { action: 'cycleWeapon', label: 'Cycle Weapon' },
  { action: 'eat', label: 'Quick Eat Food' },
  { action: 'drink', label: 'Quick Drink Water' },
  { action: 'rotateBuild', label: 'Rotate Build Piece' },
  { action: 'upgradeBuild', label: 'Upgrade Structure' },
  { action: 'inventory', label: 'Open Inventory' },
  { action: 'crafting', label: 'Open Crafting' },
  { action: 'building', label: 'Open Building Menu' },
  { action: 'map', label: 'Open Island Map' },
];

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'hi', label: 'हिन्दी' },
];

function formatKeyCode(code: string): string {
  if (code === 'Space') return 'SPACE';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code.toUpperCase();
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const [tab, setTab] = useState<SettingsTab>('graphics');
  const [showLayoutEditor, setShowLayoutEditor] = useState(false);
  const [listeningAction, setListeningAction] = useState<KeyBindAction | null>(null);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const t = getUiStrings(settings.language);

  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  const updateControls = (patch: Partial<GameSettings['controls']>) => {
    onChange({
      ...settings,
      controls: {
        ...settings.controls,
        ...patch,
      },
    });
  };

  useEffect(() => {
    const checkPads = () => {
      if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      let found: string | null = null;
      for (let i = 0; i < pads.length; i++) {
        if (pads[i]?.connected) {
          found = pads[i]!.id;
          break;
        }
      }
      setGamepadName(found);
    };
    checkPads();
    const timer = window.setInterval(checkPads, 700);
    window.addEventListener('gamepadconnected', checkPads);
    window.addEventListener('gamepaddisconnected', checkPads);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('gamepadconnected', checkPads);
      window.removeEventListener('gamepaddisconnected', checkPads);
    };
  }, []);

  useEffect(() => {
    if (!listeningAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      const nextBindings = { ...settings.controls.keyBindings };
      const oldCode = nextBindings[listeningAction];
      for (const act of Object.keys(nextBindings) as KeyBindAction[]) {
        if (act !== listeningAction && nextBindings[act] === e.code) {
          nextBindings[act] = oldCode;
        }
      }
      nextBindings[listeningAction] = e.code;
      updateControls({ keyBindings: nextBindings });
      setListeningAction(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  if (showLayoutEditor) {
    return (
      <TouchLayoutEditor
        controls={settings.controls}
        onSave={(nextControls) => {
          update('controls', nextControls);
          setShowLayoutEditor(false);
        }}
        onCancel={() => setShowLayoutEditor(false)}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 animate-aaa-fade"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-2xl tactical-panel rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-aaa-modal">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-950/75 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-bold tracking-wider text-white uppercase">
              {t.settings} &amp; PERFORMANCE
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 py-2 bg-slate-950/55 border-b border-white/10 flex gap-1.5 overflow-x-auto survival-scroll shrink-0">
          <button
            onClick={() => setTab('graphics')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
              tab === 'graphics' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" /> Graphics &amp; Performance
          </button>
          <button
            onClick={() => setTab('audio')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
              tab === 'audio' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" /> Audio &amp; Language
          </button>
          <button
            onClick={() => setTab('controller')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
              tab === 'controller' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" /> Controls &amp; Sensitivity
          </button>
          <button
            onClick={() => setTab('keybinds')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
              tab === 'keybinds' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" /> Key Bindings
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 p-4 sm:p-5 overflow-y-auto survival-scroll flex flex-col gap-5 text-sm">
          {tab === 'graphics' && (
            <>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Graphics Quality Preset
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => update('graphicsQuality', q)}
                      className={`py-2 rounded-lg font-bold uppercase text-xs border transition cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'bg-slate-950/75 border-white/15 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution Scale & Foliage Density */}
              <div className="flex flex-col gap-3 bg-slate-950/65 border border-white/10 rounded-xl p-3.5">
                <label className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-300 w-36 shrink-0">Resolution Scale</span>
                  <input
                    type="range"
                    min={0.5}
                    max={1.25}
                    step={0.05}
                    value={settings.resolutionScale}
                    onChange={(e) => update('resolutionScale', parseFloat(e.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="text-xs font-mono-hud tabular-nums text-amber-300 w-11 text-right">
                    {Math.round(settings.resolutionScale * 100)}%
                  </span>
                </label>

                <label className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-300 w-36 shrink-0">Foliage Density</span>
                  <input
                    type="range"
                    min={0.25}
                    max={1.0}
                    step={0.05}
                    value={settings.foliageDensity}
                    onChange={(e) => update('foliageDensity', parseFloat(e.target.value))}
                    className="flex-1 accent-emerald-400"
                  />
                  <span className="text-xs font-mono-hud tabular-nums text-emerald-300 w-11 text-right">
                    {Math.round(settings.foliageDensity * 100)}%
                  </span>
                </label>
              </div>

              {/* Shadow Quality & Texture Quality */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-950/65 border border-white/10 rounded-xl p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Shadow Quality
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['off', 'low', 'medium', 'high'] as ShadowQuality[]).map((sq) => (
                      <button
                        key={sq}
                        onClick={() => update('shadowQuality', sq)}
                        className={`py-1.5 rounded text-[11px] font-bold uppercase border cursor-pointer ${
                          settings.shadowQuality === sq
                            ? 'bg-sky-500 border-sky-400 text-slate-950'
                            : 'bg-slate-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {sq}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-950/65 border border-white/10 rounded-xl p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Texture Quality
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['low', 'medium', 'high'] as TextureQuality[]).map((tq) => (
                      <button
                        key={tq}
                        onClick={() => update('textureQuality', tq)}
                        className={`py-1.5 rounded text-[11px] font-bold uppercase border cursor-pointer ${
                          settings.textureQuality === tq
                            ? 'bg-sky-500 border-sky-400 text-slate-950'
                            : 'bg-slate-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {tq}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Performance Options: FPS Target & Show FPS */}
              <div className="bg-slate-950/65 border border-white/10 rounded-xl p-3.5 flex flex-col gap-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Performance Settings
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-300">Target Frame Rate</span>
                  <div className="flex gap-1.5">
                    {(
                      [
                        [30, '30 FPS (Battery)'],
                        [60, '60 FPS'],
                        [0, 'Uncapped'],
                      ] as [TargetFpsMode, string][]
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        onClick={() => update('targetFps', mode)}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold border cursor-pointer ${
                          settings.targetFps === mode
                            ? 'bg-amber-500 border-amber-400 text-slate-950'
                            : 'bg-slate-900 border-white/10 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-300">Display FPS Counter on HUD</span>
                  <button
                    onClick={() => update('showFps', !settings.showFps)}
                    className={`px-3 py-1 rounded text-xs font-bold border cursor-pointer ${
                      settings.showFps
                        ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                        : 'bg-slate-900 border-white/10 text-slate-400'
                    }`}
                  >
                    {settings.showFps ? 'SHOWN' : 'HIDDEN'}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <>
              <div className="flex flex-col gap-3 bg-slate-950/65 border border-white/10 rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Volume2 className="w-4 h-4 text-sky-400" /> Sound &amp; Music Levels
                </div>
                {(
                  [
                    ['masterVolume', 'Master Volume'],
                    ['sfxVolume', 'Sound Volume (SFX)'],
                    ['ambientVolume', 'Music & Ambience'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-300 w-36 shrink-0">{label}</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings[key]}
                      onChange={(e) => update(key, parseFloat(e.target.value))}
                      className="flex-1 accent-amber-500"
                    />
                    <span className="text-xs font-mono-hud tabular-nums text-amber-300 w-10 text-right shrink-0">
                      {Math.round(settings[key] * 100)}%
                    </span>
                  </label>
                ))}
              </div>

              <div className="bg-slate-950/65 border border-white/10 rounded-xl p-4 flex flex-col gap-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  <Globe className="w-4 h-4 text-emerald-400" /> Interface Language
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => update('language', lang.code)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        settings.language === lang.code
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'bg-slate-900 border-white/15 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'controller' && (
            <>
              <div className="flex flex-col gap-3 bg-slate-950/65 border border-white/10 rounded-xl p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    On-Screen Touch Controls
                  </span>
                  <button
                    onClick={() => setShowLayoutEditor(true)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Move className="w-3.5 h-3.5" /> Customize Touch Layout
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['auto', 'on', 'off'] as TouchControlsMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => update('touchControls', m)}
                      className={`py-2 rounded-lg font-bold uppercase text-xs border transition cursor-pointer ${
                        settings.touchControls === m
                          ? 'bg-sky-500 border-sky-400 text-slate-950'
                          : 'bg-slate-900 border-white/15 text-slate-300'
                      }`}
                    >
                      {m === 'auto' ? 'Auto Detect' : m === 'on' ? 'Always On' : 'Off'}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-400 mb-1.5">Touch Layout Preset</div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {(
                      [
                        ['default', 'Default'],
                        ['claw', '4-Finger Claw'],
                        ['left_handed', 'Left-Handed'],
                        ['compact', 'Compact'],
                        ['custom', 'Custom'],
                      ] as [TouchLayoutPreset, string][]
                    ).map(([presetId, label]) => (
                      <button
                        key={presetId}
                        onClick={() => {
                          if (presetId === 'custom') {
                            setShowLayoutEditor(true);
                          } else {
                            updateControls({
                              touchPreset: presetId,
                              touchPositions: createTouchPresetPositions(presetId),
                            });
                          }
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          settings.controls.touchPreset === presetId
                            ? 'bg-amber-500 border-amber-400 text-slate-950'
                            : 'bg-slate-900 border-white/15 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-slate-300 w-32 shrink-0">Button Size</span>
                  <input
                    type="range"
                    min={0.75}
                    max={1.4}
                    step={0.05}
                    value={settings.controls.buttonScale}
                    onChange={(e) => updateControls({ buttonScale: parseFloat(e.target.value) })}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="text-xs font-mono-hud tabular-nums text-slate-400 w-10 text-right">
                    {settings.controls.buttonScale.toFixed(2)}x
                  </span>
                </label>

                <label className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-300 w-32 shrink-0">Joystick Size</span>
                  <input
                    type="range"
                    min={0.8}
                    max={1.4}
                    step={0.05}
                    value={settings.controls.joystickScale}
                    onChange={(e) => updateControls({ joystickScale: parseFloat(e.target.value) })}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="text-xs font-mono-hud tabular-nums text-slate-400 w-10 text-right">
                    {settings.controls.joystickScale.toFixed(2)}x
                  </span>
                </label>

                <label className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-300 w-32 shrink-0">Touch Opacity</span>
                  <input
                    type="range"
                    min={0.35}
                    max={1.0}
                    step={0.05}
                    value={settings.controls.touchOpacity}
                    onChange={(e) => updateControls({ touchOpacity: parseFloat(e.target.value) })}
                    className="flex-1 accent-sky-400"
                  />
                  <span className="text-xs font-mono-hud tabular-nums text-slate-400 w-10 text-right">
                    {Math.round(settings.controls.touchOpacity * 100)}%
                  </span>
                </label>
              </div>

              <div className="flex flex-col gap-3 bg-slate-950/65 border border-white/10 rounded-xl p-3.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Camera &amp; Aim Sensitivity
                </div>
                <label className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-300 w-32 shrink-0">Look Sensitivity</span>
                  <input
                    type="range"
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    value={settings.cameraSensitivity}
                    onChange={(e) => update('cameraSensitivity', parseFloat(e.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="text-xs font-mono-hud tabular-nums text-slate-400 w-10 text-right">
                    {settings.cameraSensitivity.toFixed(1)}x
                  </span>
                </label>

                <label className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-300 w-32 shrink-0">Aim Zoom Sens</span>
                  <input
                    type="range"
                    min={0.35}
                    max={1.5}
                    step={0.05}
                    value={settings.controls.aimSensitivity}
                    onChange={(e) => updateControls({ aimSensitivity: parseFloat(e.target.value) })}
                    className="flex-1 accent-sky-400"
                  />
                  <span className="text-xs font-mono-hud tabular-nums text-slate-400 w-10 text-right">
                    {settings.controls.aimSensitivity.toFixed(2)}x
                  </span>
                </label>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-slate-300">Invert Vertical Look (Y-Axis)</span>
                  <button
                    onClick={() => updateControls({ invertY: !settings.controls.invertY })}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                      settings.controls.invertY
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-slate-900 border-white/15 text-slate-300'
                    }`}
                  >
                    {settings.controls.invertY ? 'INVERTED' : 'NORMAL'}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 bg-slate-950/65 border border-white/10 rounded-xl p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <Gamepad2 className="w-4 h-4 text-emerald-400" /> External Gamepad
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      gamepadName
                        ? 'bg-emerald-950 border border-emerald-600 text-emerald-300'
                        : 'bg-slate-900 border-white/10 text-slate-400'
                    }`}
                  >
                    {gamepadName ? `Connected: ${gamepadName.slice(0, 28)}` : 'No Gamepad Detected'}
                  </span>
                </div>
                <label className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-300 w-32 shrink-0">Stick Deadzone</span>
                  <input
                    type="range"
                    min={0.06}
                    max={0.35}
                    step={0.02}
                    value={settings.controls.gamepadDeadzone}
                    onChange={(e) => updateControls({ gamepadDeadzone: parseFloat(e.target.value) })}
                    className="flex-1 accent-emerald-500"
                  />
                  <span className="text-xs font-mono-hud tabular-nums text-slate-400 w-10 text-right">
                    {Math.round(settings.controls.gamepadDeadzone * 100)}%
                  </span>
                </label>
              </div>
            </>
          )}

          {tab === 'keybinds' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  Click any binding and press a key to remap (Esc cancels).
                </span>
                <button
                  onClick={() => updateControls({ keyBindings: { ...DEFAULT_KEY_BINDINGS } })}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Keys
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ACTION_LABELS.map(({ action, label }) => {
                  const isListening = listeningAction === action;
                  return (
                    <div
                      key={action}
                      className="flex items-center justify-between gap-2 bg-slate-950/75 border border-white/10 rounded-lg px-3 py-2"
                    >
                      <span className="text-xs text-slate-200 font-medium truncate">{label}</span>
                      <button
                        onClick={() => setListeningAction(isListening ? null : action)}
                        className={`px-2.5 py-1 rounded text-[11px] font-mono-hud font-bold min-w-[74px] text-center border cursor-pointer ${
                          isListening
                            ? 'bg-amber-500 border-amber-300 text-slate-950'
                            : 'bg-slate-900 hover:bg-slate-800 border-white/15 text-amber-300'
                        }`}
                      >
                        {isListening ? 'PRESS KEY' : formatKeyCode(settings.controls.keyBindings[action])}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-5 py-3 bg-slate-950/80 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={() =>
              onChange({
                ...DEFAULT_SETTINGS,
                controls: {
                  ...DEFAULT_SETTINGS.controls,
                  touchPositions: createTouchPresetPositions('default'),
                  keyBindings: { ...DEFAULT_KEY_BINDINGS },
                },
              })
            }
            className="px-3 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
          >
            {t.resetAll}
          </button>
          <button
            onClick={onClose}
            className="flex-1 max-w-xs py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold tracking-wider cursor-pointer"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
};
