import React, { useEffect, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Axe,
  Backpack,
  Building2,
  ChevronRight,
  CloudLightning,
  CloudRain,
  CloudSun,
  Crosshair,
  Droplets,
  Eye,
  Footprints,
  Hammer,
  Hand,
  Heart,
  Layers,
  Mountain,
  Pause,
  Pickaxe,
  RotateCw,
  Save,
  Settings,
  Skull,
  Sun,
  Sword,
  Target,
  Thermometer,
  Trees,
  Upload,
  Users,
  Utensils,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { getUiStrings } from '../game/i18n';
import { ITEMS, WEAPON_STATS } from '../game/items';
import { ISLAND_RADIUS } from '../game/terrain';
import { GameSettings, HudSnapshot, InventorySlot, ResourceNotification, TouchControlKey } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface GameHUDProps {
  hud: HudSnapshot;
  inventory: (InventorySlot | null)[];
  hotbar: (string | null)[];
  notifications: ResourceNotification[];
  settings: GameSettings;
  showTouchControls: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onSprintChange: (active: boolean) => void;
  onToggleSprint: () => void;
  onJump: () => void;
  onCrouch: () => void;
  onAttack: () => void;
  onChop: () => void;
  onMine: () => void;
  onCollect: () => void;
  onEat: () => void;
  onDrink: () => void;
  onReload: () => void;
  onToggleAim: () => void;
  onInteract: () => void;
  onSelectHotbar: (idx: number) => void;
  onCycleWeapon: () => void;
  onOpenInventory: () => void;
  onOpenCrafting: () => void;
  onOpenBuildingMenu: () => void;
  onOpenMap: () => void;
  onOpenSettings: () => void;
  onCancelCraft: () => void;
  onPause: () => void;
  onSave: () => void;
  onRotateBuild: () => void;
  onAdjustBuildDist: (delta: number) => void;
  onCancelBuild: () => void;
  onUpgradeBuild: () => void;
}

function formatTime(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const COMPASS_POINTS: { deg: number; label: string; major: boolean }[] = [
  { deg: 0, label: 'N', major: true },
  { deg: 22.5, label: '', major: false },
  { deg: 45, label: 'NE', major: false },
  { deg: 67.5, label: '', major: false },
  { deg: 90, label: 'E', major: true },
  { deg: 112.5, label: '', major: false },
  { deg: 135, label: 'SE', major: false },
  { deg: 157.5, label: '', major: false },
  { deg: 180, label: 'S', major: true },
  { deg: 202.5, label: '', major: false },
  { deg: 225, label: 'SW', major: false },
  { deg: 247.5, label: '', major: false },
  { deg: 270, label: 'W', major: true },
  { deg: 292.5, label: '', major: false },
  { deg: 315, label: 'NW', major: false },
  { deg: 337.5, label: '', major: false },
];

function yawToDegrees(yawRad: number): number {
  return (((-yawRad * 180) / Math.PI) % 360 + 360) % 360;
}

const TransparentStatBar: React.FC<{
  icon: React.ReactNode;
  value: number;
  max?: number;
  gradientClass: string;
  label: string;
  critical?: boolean;
}> = ({ icon, value, max = 100, gradientClass, label, critical = false }) => {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="flex items-center gap-1 sm:gap-1.5" title={label}>
      <span className="shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">{icon}</span>
      <span
        className={`font-mono-hud text-[9px] sm:text-[11px] font-bold tabular-nums w-9 sm:w-12 leading-none hud-text-shadow ${
          critical ? 'text-rose-300' : 'text-white'
        }`}
      >
        {Math.round(value)}/{max}
      </span>
      <div className="w-12 sm:w-22 md:w-28 h-1.5 sm:h-2 rounded-full hud-bar-track overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-150 ${
            critical ? 'bg-gradient-to-r from-rose-600 to-rose-400 animate-aaa-pulse' : gradientClass
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  inventory,
  hotbar,
  notifications,
  settings,
  showTouchControls,
  onJoystickMove,
  onSprintChange,
  onToggleSprint,
  onJump,
  onCrouch,
  onAttack,
  onChop,
  onMine,
  onCollect,
  onEat,
  onDrink,
  onReload,
  onToggleAim,
  onInteract,
  onSelectHotbar,
  onCycleWeapon,
  onOpenInventory,
  onOpenCrafting,
  onOpenBuildingMenu,
  onOpenMap,
  onOpenSettings,
  onCancelCraft,
  onPause,
  onSave,
  onRotateBuild,
  onAdjustBuildDist,
  onCancelBuild,
  onUpgradeBuild,
}) => {
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyAutoSprint = useRef<boolean>(false);
  const t = getUiStrings(settings.language);

  const durabilityLookup = useMemo(() => {
    const map = new Map<string, { dur: number; max: number }>();
    for (const slot of inventory) {
      if (slot && slot.durability !== undefined && slot.maxDurability && !map.has(slot.itemId)) {
        map.set(slot.itemId, { dur: slot.durability, max: slot.maxDurability });
      }
    }
    return map;
  }, [inventory]);

  const itemTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const slot of inventory) {
      if (!slot) continue;
      map.set(slot.itemId, (map.get(slot.itemId) ?? 0) + slot.quantity);
    }
    return map;
  }, [inventory]);

  // Render Circular Tactical Radar Minimap (matching AAA gold-rimmed island radar)
  useEffect(() => {
    const canvas = miniCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = 0.09;

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 1, 0, Math.PI * 2);
    ctx.clip();

    // Tropical sea deep ocean background
    const seaGrad = ctx.createRadialGradient(half, half, 4, half, half, half);
    seaGrad.addColorStop(0, '#0f5c7a');
    seaGrad.addColorStop(1, '#08324a');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, size, size);

    const islandCx = half - hud.playerX * scale;
    const islandCy = half - hud.playerZ * scale;

    // Sandy coastal ring + lush jungle interior
    ctx.fillStyle = '#c9b37c';
    ctx.beginPath();
    ctx.arc(islandCx, islandCy, ISLAND_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d7a3e';
    ctx.beginPath();
    ctx.arc(islandCx, islandCy, ISLAND_RADIUS * 0.94 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Eastern Sun-Scorched Desert sector tint
    ctx.fillStyle = 'rgba(214, 168, 92, 0.72)';
    ctx.beginPath();
    ctx.arc(half + (380 - hud.playerX) * scale, half + (15 - hud.playerZ) * scale, 220 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Central Highland / Mountain contour
    ctx.fillStyle = 'rgba(92, 108, 94, 0.75)';
    ctx.beginPath();
    ctx.arc(half + (0 - hud.playerX) * scale, half + (-80 - hud.playerZ) * scale, 130 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Fresh lagoon marker
    ctx.fillStyle = 'rgba(26, 168, 224, 0.85)';
    ctx.beginPath();
    ctx.arc(half + (-160 - hud.playerX) * scale, half + (106 - hud.playerZ) * scale, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle radar crosshairs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.55, 0, Math.PI * 2);
    ctx.stroke();

    let drawnBaseIcon = false;
    for (const ent of hud.minimapEntities) {
      const mx = half + (ent.x - hud.playerX) * scale;
      const mz = half + (ent.z - hud.playerZ) * scale;
      if (Math.hypot(mx - half, mz - half) > half - 4) continue;

      if (ent.kind === 'landmark') {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(mx, mz, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.kind === 'building') {
        if (!drawnBaseIcon) {
          drawnBaseIcon = true;
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(mx, mz - 4.5);
          ctx.lineTo(mx + 4.5, mz);
          ctx.lineTo(mx + 3.2, mz);
          ctx.lineTo(mx + 3.2, mz + 4);
          ctx.lineTo(mx - 3.2, mz + 4);
          ctx.lineTo(mx - 3.2, mz);
          ctx.lineTo(mx - 4.5, mz);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(mx - 1.5, mz - 1.5, 3, 3);
        }
      } else if (ent.kind === 'peer') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(mx, mz, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'zombie' || ent.kind === 'wolf' || ent.kind === 'bear') {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(mx, mz, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (ent.kind === 'deer' || ent.kind === 'boar') {
        ctx.fillStyle = '#bef264';
        ctx.beginPath();
        ctx.arc(mx, mz, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player FOV cone + bright directional triangle
    ctx.translate(half, half);
    ctx.rotate(-hud.playerYaw);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 15, -Math.PI * 0.5 - 0.45, -Math.PI * 0.5 + 0.45);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4.2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [hud]);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    const knob = joyKnobRef.current;
    if (!el || !knob) return;
    const rect = el.getBoundingClientRect();
    const scale = Math.max(0.4, rect.width / Math.max(1, el.offsetWidth));
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(20, el.offsetWidth * 0.38);
    let dx = (clientX - cx) / scale;
    let dy = (clientY - cy) / scale;
    const rawDist = Math.hypot(dx, dy);
    if (rawDist > maxR) {
      dx = (dx / rawDist) * maxR;
      dy = (dy / rawDist) * maxR;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const nx = dx / maxR;
    const ny = dy / maxR;
    onJoystickMove(nx, ny);

    const wantsAutoSprint = rawDist > maxR * 0.94 && ny < -0.78;
    if (wantsAutoSprint && !joyAutoSprint.current) {
      joyAutoSprint.current = true;
      onSprintChange(true);
    } else if (!wantsAutoSprint && joyAutoSprint.current) {
      joyAutoSprint.current = false;
      onSprintChange(false);
    }
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
    if (joyAutoSprint.current) {
      joyAutoSprint.current = false;
      onSprintChange(false);
    }
    onJoystickMove(0, 0);
  };

  const eqWeapon = hud.equippedWeapon;
  const eqStats = eqWeapon ? WEAPON_STATS[eqWeapon] : null;
  const eqReserveAmmo = eqStats?.ammoItemId ? itemTotals.get(eqStats.ammoItemId) ?? 0 : 0;

  const weatherIcon =
    hud.weather === 'storm' ? (
      <CloudLightning className="w-3.5 h-3.5 text-amber-300" />
    ) : hud.weather === 'rain' ? (
      <CloudRain className="w-3.5 h-3.5 text-sky-300" />
    ) : hud.weather === 'wind' ? (
      <Wind className="w-3.5 h-3.5 text-teal-300" />
    ) : hud.weather === 'fog' ? (
      <CloudSun className="w-3.5 h-3.5 text-slate-200" />
    ) : (
      <Sun className="w-3.5 h-3.5 text-amber-300" />
    );

  let objective = 'Inspect Flight 404 Black Box at Crash Beach';
  if (hud.mystery.blackBoxFound && !hud.mystery.militaryCipherFound) {
    objective = 'Explore Blackwater Camp (NE) for Transceiver';
  } else if (hud.mystery.militaryCipherFound && !hud.mystery.caveArtifactFound) {
    objective = 'Enter Crystal Cavern (NE) for Power Crystal';
  } else if (hud.mystery.caveArtifactFound && !hud.mystery.beaconRepaired) {
    objective = 'Climb Signal Peak & Repair Rescue Beacon';
  } else if (hud.mystery.beaconRepaired) {
    objective = 'Rescue Signal Active!';
  }

  const headingDeg = yawToDegrees(hud.playerYaw);
  const fpsColor = hud.fps >= 45 ? 'text-emerald-300' : hud.fps >= 28 ? 'text-amber-300' : 'text-rose-400';

  const criticalHealth = hud.stats.health <= 25;
  const criticalHunger = hud.stats.hunger <= 20;
  const criticalThirst = hud.stats.thirst <= 20;
  const anyCritical = criticalHealth || criticalHunger || criticalThirst;

  const criticalLabels: string[] = [];
  if (criticalHealth) criticalLabels.push('LOW HEALTH');
  if (criticalHunger) criticalLabels.push(hud.stats.hunger <= 0 ? 'STARVING' : 'LOW HUNGER');
  if (criticalThirst) criticalLabels.push(hud.stats.thirst <= 0 ? 'DEHYDRATED' : 'LOW THIRST');

  const ctrl = settings.controls;
  const isLeftHanded = ctrl.touchPreset === 'left_handed';
  const kb = ctrl.keyBindings;
  const keyTag = (code: string) =>
    code === 'Space' ? 'SPC' : code.startsWith('Key') ? code.slice(3) : code.toUpperCase();

  const touchZoneStyle = (key: TouchControlKey, isJoystick = false): React.CSSProperties => {
    const pos = ctrl.touchPositions[key];
    const baseScale = isJoystick ? ctrl.joystickScale : ctrl.buttonScale;
    const totalScale = Math.max(0.65, Math.min(1.5, pos.scale * baseScale));
    const hasOffset = pos.dx !== 0 || pos.dy !== 0 || Math.abs(totalScale - 1) > 0.01;
    return {
      transform: hasOffset ? `translate(${pos.dx}px, ${pos.dy}px) scale(${totalScale})` : undefined,
      opacity: showTouchControls ? ctrl.touchOpacity : 1,
      transformOrigin: key === 'joystick' ? (isLeftHanded ? 'bottom right' : 'bottom left') : 'bottom center',
    };
  };

  // AAA Bottom-Center Menu Circle Buttons + Inline Tactical Hotbar Slots
  const menuButtonsInline = (compact: boolean) => (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      style={touchZoneStyle('menuTabs')}
      className="pointer-events-auto flex items-end gap-1.5 sm:gap-2"
    >
      <button
        onClick={onOpenInventory}
        className="group flex flex-col items-center gap-0.5 cursor-pointer"
        title={`${t.inventory} (${keyTag(kb.inventory)})`}
      >
        <div
          className={`${
            compact ? 'w-8 h-8' : 'w-8 h-8 md:w-10 md:h-10'
          } rounded-full bg-black/45 group-hover:bg-amber-500/25 border-2 border-white/65 group-hover:border-amber-300 flex items-center justify-center transition shadow-md`}
        >
          <Backpack className="w-4 h-4 md:w-4.5 md:h-4.5 text-white" />
        </div>
        <span className="text-[8px] md:text-[9px] font-bold text-white hud-text-shadow leading-none tracking-wide">
          {t.inventory}
        </span>
      </button>

      <button
        onClick={onOpenCrafting}
        className="group flex flex-col items-center gap-0.5 cursor-pointer"
        title={`${t.crafting} (${keyTag(kb.crafting)})`}
      >
        <div
          className={`${
            compact ? 'w-8 h-8' : 'w-8 h-8 md:w-10 md:h-10'
          } rounded-full bg-black/45 group-hover:bg-amber-500/25 border-2 border-white/65 group-hover:border-amber-300 flex items-center justify-center transition shadow-md`}
        >
          <Hammer className="w-4 h-4 md:w-4.5 md:h-4.5 text-amber-200" />
        </div>
        <span className="text-[8px] md:text-[9px] font-bold text-white hud-text-shadow leading-none tracking-wide">
          {t.crafting}
        </span>
      </button>

      <button
        onClick={onOpenBuildingMenu}
        className="group flex flex-col items-center gap-0.5 cursor-pointer"
        title={`${t.building} (${keyTag(kb.building)})`}
      >
        <div
          className={`${
            compact ? 'w-8 h-8' : 'w-8 h-8 md:w-10 md:h-10'
          } rounded-full bg-black/45 group-hover:bg-sky-500/25 border-2 border-white/65 group-hover:border-sky-300 flex items-center justify-center transition shadow-md`}
        >
          <Building2 className="w-4 h-4 md:w-4.5 md:h-4.5 text-sky-200" />
        </div>
        <span className="text-[8px] md:text-[9px] font-bold text-white hud-text-shadow leading-none tracking-wide">
          {t.building}
        </span>
      </button>

      {hud.nearbyUpgradeTarget && (
        <button
          onClick={onUpgradeBuild}
          className="group flex flex-col items-center gap-0.5 cursor-pointer"
          title={`Upgrade Structure (${keyTag(kb.upgradeBuild)})`}
        >
          <div
            className={`${
              compact ? 'w-8 h-8' : 'w-8 h-8 md:w-10 md:h-10'
            } rounded-full bg-cyan-950/65 border-2 border-cyan-300 flex items-center justify-center transition shadow-md`}
          >
            <Upload className="w-4 h-4 text-cyan-200" />
          </div>
          <span className="text-[8px] md:text-[9px] font-bold text-cyan-200 hud-text-shadow leading-none">UPG</span>
        </button>
      )}
    </div>
  );

  const hotbarElement = (compact: boolean) => (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      style={touchZoneStyle('hotbar')}
      className="pointer-events-auto flex items-center gap-1"
    >
      {hotbar.map((itemId, idx) => {
        const active = hud.activeHotbarIndex === idx;
        const def = itemId ? ITEMS[itemId] : null;
        const dur = itemId ? durabilityLookup.get(itemId) : undefined;
        const durPct = dur ? Math.max(0, Math.min(100, (dur.dur / dur.max) * 100)) : null;
        const count = itemId ? itemTotals.get(itemId) ?? 0 : 0;
        const wStats = def?.weaponKind ? WEAPON_STATS[def.weaponKind] : null;
        const magCount = wStats?.isRanged ? hud.ammoInMag[def!.weaponKind!] : null;

        return (
          <button
            key={idx}
            onClick={() => onSelectHotbar(idx)}
            className={`relative ${
              compact ? 'w-8 h-8' : 'w-8 h-8 md:w-10 md:h-10'
            } rounded-md flex items-center justify-center border-2 transition cursor-pointer ${
              active
                ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                : 'bg-black/45 border-white/35 hover:border-white/70'
            }`}
            title={def ? def.name : `Slot ${idx + 1}`}
          >
            <span className="absolute top-0.5 left-1 text-[8px] font-mono-hud font-bold text-white/60 leading-none">
              {idx + 1}
            </span>
            {itemId && <ItemIcon itemId={itemId} className="w-4 h-4 md:w-5 md:h-5 drop-shadow" />}

            {magCount !== null ? (
              <span className="absolute bottom-1 right-0.5 text-[9px] font-mono-hud font-bold text-amber-300 leading-none hud-text-shadow">
                {magCount}
              </span>
            ) : count > 1 ? (
              <span className="absolute bottom-1 right-0.5 text-[9px] font-mono-hud font-bold text-white leading-none hud-text-shadow">
                {count}
              </span>
            ) : null}

            {durPct !== null && (
              <div className="absolute bottom-0.5 left-1 right-1 h-1 rounded-full bg-black/75 overflow-hidden">
                <div
                  className={`h-full ${
                    durPct > 50 ? 'bg-emerald-400' : durPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${durPct}%` }}
                />
              </div>
            )}
          </button>
        );
      })}

      <button
        onClick={onCycleWeapon}
        className="w-5 h-8 md:w-7 md:h-10 rounded-md bg-black/35 hover:bg-black/55 border border-white/25 flex items-center justify-center text-amber-300 cursor-pointer"
        title={`Cycle Weapon (${keyTag(kb.cycleWeapon)})`}
      >
        <ChevronRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
      </button>
    </div>
  );

  // Sliding compass ticks centered dynamically at headingDeg
  const compassTicks = useMemo(() => {
    const items: { key: string; offsetDeg: number; label: string; major: boolean }[] = [];
    for (const pt of COMPASS_POINTS) {
      let diff = ((pt.deg - headingDeg + 540) % 360) - 180;
      if (Math.abs(diff) <= 85) {
        items.push({ key: `${pt.deg}`, offsetDeg: diff, label: pt.label, major: pt.major });
      }
    }
    return items;
  }, [headingDeg]);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between hud-safe-inset overflow-hidden">
      {/* Subtle Danger Vignette when survival stats are critical */}
      {anyCritical && (
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={{
            boxShadow: criticalHealth
              ? 'inset 0 0 95px rgba(225, 29, 72, 0.55)'
              : 'inset 0 0 65px rgba(245, 158, 11, 0.3)',
          }}
        />
      )}

      {/* TOP REGION: Wordmark + 4 Transparent Stat Bars (Left) | Sliding Compass Tape (Center) | Radar Minimap + Gear/Pause (Right) */}
      <div className="relative z-10 flex flex-col gap-0.5 shrink-0">
        <div className="flex items-start justify-between gap-2">
          {/* Top-Left: Wordmark, Day/Time & Transparent Survival Bars (Zero Opaque Panel!) */}
          <div className="flex flex-col gap-0.5 sm:gap-1 min-w-0 shrink-0">
            <div className="font-display font-bold text-[11px] sm:text-sm md:text-base tracking-wider leading-none text-white hud-text-shadow whitespace-nowrap">
              ARIYAN SURVIVAL <span className="text-amber-400">3D</span>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-xs font-semibold text-white/95 hud-text-shadow whitespace-nowrap">
              {weatherIcon}
              <span className="tabular-nums">
                {t.day} {String(hud.dayCount).padStart(2, '0')} · {formatTime(hud.timeOfDay)}
              </span>
              {settings.showFps && (
                <span className={`font-mono-hud text-[9px] sm:text-[10px] font-bold tabular-nums ${fpsColor}`}>
                  {hud.fps} FPS
                </span>
              )}
              {hud.coopCount > 0 && (
                <span className="flex items-center gap-0.5 text-sky-300 font-bold">
                  <Users className="w-3 h-3" /> {hud.coopCount}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-0.5 mt-0.5">
              <TransparentStatBar
                icon={<Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-500 fill-rose-500/80" />}
                value={hud.stats.health}
                gradientClass="bg-gradient-to-r from-rose-600 to-rose-400"
                label={t.health}
                critical={criticalHealth}
              />
              <TransparentStatBar
                icon={<Utensils className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-orange-400" />}
                value={hud.stats.hunger}
                gradientClass="bg-gradient-to-r from-orange-600 to-amber-400"
                label={t.hunger}
                critical={criticalHunger}
              />
              <TransparentStatBar
                icon={<Droplets className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-400 fill-cyan-400/50" />}
                value={hud.stats.thirst}
                gradientClass="bg-gradient-to-r from-cyan-500 to-sky-300"
                label={t.thirst}
                critical={criticalThirst}
              />
              <TransparentStatBar
                icon={<Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-yellow-400 fill-yellow-400/80" />}
                value={hud.stats.stamina}
                gradientClass="bg-gradient-to-r from-amber-500 to-yellow-300"
                label={t.stamina}
              />
            </div>

            {/* Micro Biome + Resource Strip (Transparent Floating Icons) */}
            <div className="hidden sm:flex items-center gap-2.5 text-[10px] font-bold text-white/90 hud-text-shadow tabular-nums mt-0.5">
              <span className="flex items-center gap-0.5 text-sky-200">
                <Thermometer className="w-3 h-3 text-amber-300" />
                {hud.stats.temperature.toFixed(0)}°C · {hud.biome}
              </span>
              <span className="flex items-center gap-0.5" title="Wood">
                <Trees className="w-3 h-3 text-amber-300" /> {hud.resources.wood}
              </span>
              <span className="flex items-center gap-0.5" title="Stone">
                <Mountain className="w-3 h-3 text-slate-200" /> {hud.resources.stone}
              </span>
              <span className="flex items-center gap-0.5" title="Iron">
                <Layers className="w-3 h-3 text-sky-300" /> {hud.resources.iron}
              </span>
            </div>
          </div>

          {/* Top-Center: AAA Sliding Cardinal Compass Ribbon + Objective + Target Enemy */}
          <div className="flex flex-col items-center gap-0.5 flex-1 min-w-0 px-1 pt-0.5">
            {/* Yellow Center Chevron Indicator */}
            <div className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow" />

            {/* Sliding Compass Tape */}
            <div className="relative w-full max-w-[118px] sm:max-w-none sm:w-60 md:w-80 h-5 sm:h-7 overflow-hidden hud-text-shadow">
              {compassTicks.map((tick) => {
                const pctLeft = 50 + (tick.offsetDeg / 170) * 100;
                const nearCenter = Math.abs(tick.offsetDeg) < 12;
                return (
                  <div
                    key={tick.key}
                    className="absolute top-0 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                    style={{ left: `${pctLeft}%` }}
                  >
                    {tick.label ? (
                      <span
                        className={`font-display leading-none ${
                          nearCenter
                            ? 'text-xs sm:text-base font-bold text-amber-300'
                            : tick.major
                              ? 'text-[11px] sm:text-sm font-bold text-white'
                              : 'text-[9px] sm:text-xs font-semibold text-white/80'
                        }`}
                      >
                        {tick.label}
                      </span>
                    ) : (
                      <span className="w-[1.5px] h-1.5 sm:h-2 bg-white/55 mt-1" />
                    )}
                    <span className={`w-[1px] ${tick.major ? 'h-1.5 bg-amber-300/80' : 'h-1 bg-white/40'} mt-0.5`} />
                  </div>
                );
              })}
            </div>

            <div className="hidden sm:block text-[10px] sm:text-[11px] font-semibold text-amber-100/95 hud-text-shadow text-center max-w-xs sm:max-w-md truncate">
              {objective}
            </div>

            {hud.targetEnemy && (
              <div className="mt-0.5 w-full max-w-[116px] sm:max-w-[200px] flex flex-col items-center">
                <div className="w-full flex items-center justify-between text-[9px] sm:text-[10px] font-bold text-rose-200 hud-text-shadow tabular-nums">
                  <span className="flex items-center gap-1 truncate">
                    <Skull className="w-3 h-3 text-rose-400 shrink-0" />
                    {hud.targetEnemy.name}
                  </span>
                  <span>
                    {Math.ceil(hud.targetEnemy.hp)}/{hud.targetEnemy.maxHp}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full hud-bar-track overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-100"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.targetEnemy.hp / hud.targetEnemy.maxHp) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Top-Right: Gold-Trimmed Circular Radar Minimap + Transparent Action Icons */}
          <div
            className="flex items-start gap-1 sm:gap-1.5 pointer-events-auto shrink-0"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onOpenMap}
              className="relative w-12 h-12 sm:w-18 sm:h-18 md:w-22 md:h-22 rounded-full border-2 border-amber-400/90 shadow-[0_0_16px_rgba(0,0,0,0.65)] overflow-hidden shrink-0 cursor-pointer group"
              title={`Open Full Island Map (${keyTag(kb.map)})`}
              aria-label="Open Full Island Map"
            >
              <canvas ref={miniCanvasRef} width={96} height={96} className="block w-full h-full" />
              <span className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[8px] sm:text-[9px] font-display font-bold text-amber-300 hud-text-shadow pointer-events-none">
                N
              </span>
            </button>

            <div className="flex flex-col gap-1">
              <button
                onClick={onOpenSettings}
                className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-black/35 hover:bg-black/60 border border-white/30 flex items-center justify-center text-white cursor-pointer transition"
                title={t.settings}
              >
                <Settings className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>
              <button
                onClick={onSave}
                className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-black/35 hover:bg-black/60 border border-white/30 flex items-center justify-center text-emerald-300 cursor-pointer transition"
                title={t.saveProgress}
              >
                <Save className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>
              <button
                onClick={onPause}
                className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-black/35 hover:bg-black/60 border border-white/30 flex items-center justify-center text-amber-200 cursor-pointer transition"
                title="Pause (Esc)"
              >
                <Pause className="w-3 h-3 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Critical Warning Line */}
        {anyCritical && (
          <div className="self-center flex items-center gap-1 text-rose-300 text-[10px] sm:text-xs font-extrabold tracking-wider hud-text-shadow">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>WARNING: {criticalLabels.join(' · ')}</span>
          </div>
        )}

        {/* Active Crafting Progress Strip */}
        {hud.craftingActive && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto self-center flex items-center gap-2 px-3 py-1 rounded-lg bg-black/60 backdrop-blur-sm border border-amber-400/60 min-w-[200px]"
          >
            <ItemIcon itemId={hud.craftingActive.itemId} className="w-4 h-4 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-amber-200 tabular-nums">
                <span className="truncate">{hud.craftingActive.itemName}</span>
                <span>{hud.craftingActive.remainingSec.toFixed(1)}s</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/50 overflow-hidden mt-0.5">
                <div
                  className="h-full bg-amber-400 transition-all duration-100"
                  style={{ width: `${Math.round(hud.craftingActive.progress * 100)}%` }}
                />
              </div>
            </div>
            <button
              onClick={onCancelCraft}
              className="p-1 rounded bg-rose-900/80 hover:bg-rose-800 text-rose-100 cursor-pointer"
              title="Cancel Crafting"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {hud.nearbyUpgradeTarget && (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onUpgradeBuild}
            className="pointer-events-auto self-center hidden sm:flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/45 border border-sky-400/55 text-[11px] font-bold text-sky-100 hud-text-shadow cursor-pointer"
          >
            <ArrowUpCircle className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span className="tabular-nums">
              Lv{hud.nearbyUpgradeTarget.currentTier} {hud.nearbyUpgradeTarget.label} ({hud.nearbyUpgradeTarget.hp}/
              {hud.nearbyUpgradeTarget.maxHp})
            </span>
            <span className="text-amber-300">
              {hud.nearbyUpgradeTarget.nextTier
                ? `· Lv${hud.nearbyUpgradeTarget.nextTier}: ${hud.nearbyUpgradeTarget.costLabel} [${keyTag(kb.upgradeBuild)}]`
                : '· Max Lv4'}
            </span>
          </button>
        )}
      </div>

      {/* CENTER: Crosshair Reticle, Hit Marker, Damage Readout, Target Node HP, Interact Prompt, Notifications */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center min-h-0">
        {hud.targetNode && (
          <div className="mb-2 min-w-[145px] flex flex-col items-center">
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-bold text-white hud-text-shadow mb-0.5 tabular-nums">
              <span>{hud.targetNode.label}</span>
              <span className="text-amber-300">
                {hud.targetNode.hp}/{hud.targetNode.maxHp}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full hud-bar-track overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.targetNode.kind === 'tree' ? 'bg-amber-400' : 'bg-sky-400'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.targetNode.hp / hud.targetNode.maxHp) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Crisp Tactical Reticle */}
        <div className={`relative flex items-center justify-center transition-all ${hud.isAiming ? 'w-5 h-5' : 'w-6 h-6'}`}>
          <div className={`w-1 h-1 rounded-full shadow ${hud.hitMarkerTimer > 0 ? 'bg-rose-400' : hud.isAiming ? 'bg-amber-300' : 'bg-white'}`} />
          <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-[1.5px] h-1.5 ${hud.isAiming ? 'bg-amber-300' : 'bg-white/90'}`} />
          <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-[1.5px] h-1.5 ${hud.isAiming ? 'bg-amber-300' : 'bg-white/90'}`} />
          <div className={`absolute left-0 top-1/2 -translate-y-1/2 h-[1.5px] w-1.5 ${hud.isAiming ? 'bg-amber-300' : 'bg-white/90'}`} />
          <div className={`absolute right-0 top-1/2 -translate-y-1/2 h-[1.5px] w-1.5 ${hud.isAiming ? 'bg-amber-300' : 'bg-white/90'}`} />

          {hud.hitMarkerTimer > 0 && (
            <>
              <div className="absolute w-3.5 h-[2px] bg-rose-400 rotate-45" />
              <div className="absolute w-3.5 h-[2px] bg-rose-400 -rotate-45" />
            </>
          )}
        </div>

        {hud.lastDamageDealt && (
          <div
            className={`mt-1 text-xs font-extrabold tabular-nums hud-text-shadow ${
              hud.lastDamageDealt.isKill
                ? 'text-amber-300'
                : hud.lastDamageDealt.crit
                  ? 'text-rose-300'
                  : 'text-white'
            }`}
          >
            -{hud.lastDamageDealt.amount}
            {hud.lastDamageDealt.crit ? ' CRIT!' : ''}
            {hud.lastDamageDealt.isKill ? ' KILL!' : ''}
          </div>
        )}

        {hud.interactPrompt && (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onInteract}
            className="pointer-events-auto mt-3 px-3.5 py-1 rounded-full bg-black/55 backdrop-blur-sm border border-amber-300/80 text-amber-200 text-xs sm:text-sm font-bold hud-text-shadow cursor-pointer"
          >
            {hud.interactPrompt}
          </button>
        )}

        {/* Transparent Floating Notifications */}
        <div className="absolute top-1 right-0 flex flex-col items-end gap-0.5 max-w-[210px] sm:max-w-xs">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`text-[11px] sm:text-xs font-bold hud-text-shadow text-right ${
                n.tone === 'warn'
                  ? 'text-rose-300'
                  : n.tone === 'quest'
                    ? 'text-amber-300'
                    : n.tone === 'gain'
                      ? 'text-emerald-300'
                      : 'text-slate-100'
              }`}
            >
              {n.text}
            </div>
          ))}
        </div>
      </div>

      {/* BOTTOM REGION: Virtual Joystick (Bottom-Left) | Inventory + Crafting + Hotbar (Bottom-Center) | Action Buttons (Bottom-Right) */}
      <div className="relative z-10 flex flex-col gap-1 shrink-0">
        {hud.buildModeItem && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="self-center pointer-events-auto flex flex-wrap items-center justify-center gap-1 bg-black/65 backdrop-blur-sm border border-white/20 rounded-lg px-2 py-1 text-[10px] sm:text-[11px]"
          >
            <span className={`font-bold tabular-nums ${hud.canPlaceBuilding ? 'text-emerald-300' : 'text-rose-300'}`}>
              {hud.buildModeItem.replace(/_/g, ' ').toUpperCase()} · {hud.buildDistance.toFixed(1)}m
            </span>
            <button onClick={() => onAdjustBuildDist(-0.6)} className="px-2 py-0.5 rounded bg-slate-800/90 text-white font-semibold cursor-pointer">
              -
            </button>
            <button onClick={() => onAdjustBuildDist(0.6)} className="px-2 py-0.5 rounded bg-slate-800/90 text-white font-semibold cursor-pointer">
              +
            </button>
            <button onClick={onRotateBuild} className="px-2 py-0.5 rounded bg-slate-800/90 text-white flex items-center gap-1 cursor-pointer">
              <RotateCw className="w-3 h-3" /> [{keyTag(kb.rotateBuild)}]
            </button>
            <button
              disabled={!hud.canPlaceBuilding}
              onClick={onAttack}
              className={`px-2 py-0.5 rounded font-bold ${
                hud.canPlaceBuilding ? 'bg-emerald-600 text-white cursor-pointer' : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              Place
            </button>
            <button onClick={onCancelBuild} className="px-2 py-0.5 rounded bg-rose-800/90 text-white cursor-pointer">
              Cancel
            </button>
          </div>
        )}

        {/* Active Weapon & Ammo Status Readout */}
        <div className="self-center flex flex-wrap items-center justify-center gap-2.5 text-[10px] sm:text-[11px] font-bold hud-text-shadow tabular-nums">
          <span className="font-display tracking-wide text-white">{eqStats ? eqStats.name : 'Bare Hands'}</span>
          {eqStats && eqStats.isRanged && (
            <span className="font-mono-hud text-amber-300">
              {hud.isReloading
                ? 'RELOADING...'
                : `${hud.ammoInMag[eqWeapon!]}/${eqStats.magSize} · RES ${eqReserveAmmo}`}
            </span>
          )}
          {hud.equippedDurability !== null && hud.equippedMaxDurability !== null && (
            <span
              className={`font-mono-hud ${
                hud.equippedDurability / hud.equippedMaxDurability > 0.3 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              DUR {hud.equippedDurability}/{hud.equippedMaxDurability}
            </span>
          )}
        </div>

        {/* Portrait Mobile (<640px): Inline Inventory/Crafting + Hotbar cleanly centered above thumb zones */}
        <div className="sm:hidden self-center flex flex-col items-center gap-1">
          {hotbarElement(true)}
          {menuButtonsInline(true)}
        </div>

        {/* Main Bottom Safe Row */}
        <div className={`flex items-end justify-between gap-2 w-full ${isLeftHanded ? 'flex-row-reverse' : ''}`}>
          {/* Bottom-Left: Transparent Virtual Joystick Ring with 4 Directional Triangles */}
          {showTouchControls ? (
            <div
              style={touchZoneStyle('joystick', true)}
              onPointerDown={(e) => {
                e.stopPropagation();
                joyPointerId.current = e.pointerId;
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                updateJoystick(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (joyPointerId.current === e.pointerId) updateJoystick(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (joyPointerId.current === e.pointerId) resetJoystick();
              }}
              onPointerCancel={resetJoystick}
              className="pointer-events-auto p-4 -m-4 touch-none shrink-0 flex items-center justify-center"
            >
              <div
                ref={joyRef}
                className="w-22 h-22 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full bg-black/25 border-2 border-white/45 flex items-center justify-center relative pointer-events-none shadow-lg"
              >
                {/* 4 Subtle Directional Chevrons matching AAA joystick ring */}
                <span className="absolute top-1.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-b-[6px] border-l-transparent border-r-transparent border-b-white/75" />
                <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-t-[6px] border-l-transparent border-r-transparent border-t-white/75" />
                <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[4px] border-b-[4px] border-r-[6px] border-t-transparent border-b-transparent border-r-white/75" />
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[4px] border-b-[4px] border-l-[6px] border-t-transparent border-b-transparent border-l-white/75" />

                <div
                  ref={joyKnobRef}
                  className="w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full bg-white/40 border-2 border-white/90 shadow-md pointer-events-none"
                />
              </div>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-white hud-text-shadow shrink-0">
              <span className="px-2 py-0.5 rounded-full bg-black/35 border border-white/15 font-mono-hud text-[10px]">
                {hud.isSwimming ? 'SWIM' : hud.isClimbing ? 'CLIMB' : hud.isCrouching ? 'CROUCH' : 'READY'}
              </span>
              {hud.canEat && (
                <button
                  onClick={onEat}
                  className="pointer-events-auto px-2 py-0.5 rounded-full bg-orange-600/80 text-white hover:bg-orange-500 cursor-pointer"
                >
                  [{keyTag(kb.eat)}] Eat
                </button>
              )}
              {hud.canDrink && (
                <button
                  onClick={onDrink}
                  className="pointer-events-auto px-2 py-0.5 rounded-full bg-cyan-600/80 text-white hover:bg-cyan-500 cursor-pointer"
                >
                  [{keyTag(kb.drink)}] Drink
                </button>
              )}
            </div>
          )}

          {/* Landscape Phone / Tablet / Desktop Bottom-Center: Inventory + Crafting + Build + Inline Tactical Hotbar */}
          <div className="hidden sm:flex items-end justify-center gap-1.5 md:gap-3.5 mx-auto min-w-0">
            {menuButtonsInline(false)}
            {hotbarElement(false)}
          </div>

          {/* Bottom-Right: Circular Transparent AAA Action Buttons */}
          {showTouchControls ? (
            <div className={`pointer-events-none flex flex-col gap-1 shrink-0 ${isLeftHanded ? 'items-start' : 'items-end'}`}>
              {(hud.canChop || hud.canMine || hud.canCollect || hud.canEat || hud.canDrink) && (
                <div
                  style={touchZoneStyle('contextCluster')}
                  className={`pointer-events-auto flex flex-wrap items-center gap-1 max-w-[200px] ${
                    isLeftHanded ? 'justify-start' : 'justify-end'
                  }`}
                >
                  {hud.canChop && (
                    <button
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onChop();
                      }}
                      className="h-7 px-2 rounded-full bg-amber-500/90 active:bg-amber-400 border border-amber-200 flex items-center gap-1 text-[10px] font-bold text-slate-950"
                    >
                      <Axe className="w-3 h-3" /> CHOP
                    </button>
                  )}
                  {hud.canMine && (
                    <button
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onMine();
                      }}
                      className="h-7 px-2 rounded-full bg-sky-500/90 active:bg-sky-400 border border-sky-200 flex items-center gap-1 text-[10px] font-bold text-white"
                    >
                      <Pickaxe className="w-3 h-3" /> MINE
                    </button>
                  )}
                  {hud.canCollect && (
                    <button
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onCollect();
                      }}
                      className="h-7 px-2 rounded-full bg-emerald-500/90 active:bg-emerald-400 border border-emerald-200 flex items-center gap-1 text-[10px] font-bold text-white"
                    >
                      <Hand className="w-3 h-3" /> GET
                    </button>
                  )}
                  {hud.canEat && (
                    <button
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onEat();
                      }}
                      className="h-7 px-2 rounded-full bg-orange-500/90 active:bg-orange-400 border border-orange-200 text-[10px] font-bold text-white"
                    >
                      EAT
                    </button>
                  )}
                  {hud.canDrink && (
                    <button
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onDrink();
                      }}
                      className="h-7 px-2 rounded-full bg-cyan-500/90 active:bg-cyan-400 border border-cyan-200 text-[10px] font-bold text-white"
                    >
                      DRINK
                    </button>
                  )}
                </div>
              )}

              {/* Utility Circle Cluster (Interact / Aim / Reload) */}
              <div style={touchZoneStyle('utilityCluster')} className="pointer-events-auto flex items-center gap-1.5">
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onInteract();
                  }}
                  className={`w-9 h-9 rounded-full border-2 flex items-center justify-center transition ${
                    hud.interactPrompt
                      ? 'bg-amber-400/90 border-amber-100 text-slate-950'
                      : 'bg-black/35 border-white/55 text-white'
                  }`}
                  title="Interact"
                  aria-label="Interact"
                >
                  <Eye className="w-4 h-4" />
                </button>
                {eqStats?.isRanged && (
                  <>
                    <button
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onToggleAim();
                      }}
                      className={`w-9 h-9 rounded-full border-2 flex items-center justify-center transition ${
                        hud.isAiming
                          ? 'bg-sky-500/85 border-sky-200 text-white'
                          : 'bg-black/35 border-white/55 text-sky-200'
                      }`}
                      title="Aim"
                      aria-label="Aim"
                    >
                      <Target className="w-4 h-4" />
                    </button>
                    <button
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onReload();
                      }}
                      className="w-9 h-9 rounded-full bg-black/35 border-2 border-white/55 text-amber-300 flex items-center justify-center"
                      title="Reload"
                      aria-label="Reload"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              {/* Primary Combat Circle Cluster (Sprint, Crouch, Jump, Oversized Attack) */}
              <div style={touchZoneStyle('attackCluster')} className="pointer-events-auto flex items-end gap-1.5">
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onCrouch();
                  }}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center transition ${
                    hud.isCrouching
                      ? 'bg-amber-500/85 border-amber-100 text-slate-950'
                      : 'bg-black/35 border-white/60 text-white'
                  }`}
                  title="Crouch"
                  aria-label="Crouch"
                >
                  <span className="text-[9px] font-extrabold">DUCK</span>
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onToggleSprint();
                  }}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center transition ${
                    hud.isSprinting
                      ? 'bg-emerald-500/85 border-emerald-100 text-slate-950'
                      : 'bg-black/35 border-white/60 text-emerald-300'
                  }`}
                  title="Sprint"
                  aria-label="Sprint"
                >
                  <Footprints className="w-4 h-4" />
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onJump();
                  }}
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/35 active:bg-white/25 border-2 border-white/60 flex items-center justify-center text-sky-200"
                  title="Jump"
                  aria-label="Jump"
                >
                  <span className="text-[9px] font-extrabold">JUMP</span>
                </button>
                <button
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onAttack();
                  }}
                  className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-black/40 active:bg-amber-500/60 border-2 border-white/85 flex items-center justify-center text-white shadow-lg"
                  title="Attack / Use"
                  aria-label="Attack"
                >
                  {eqStats?.isRanged ? (
                    <Crosshair className="w-6 h-6 text-amber-300" />
                  ) : (
                    <Sword className="w-6 h-6 text-white" />
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-white hud-text-shadow shrink-0">
              {eqStats?.isRanged && (
                <>
                  <button
                    onClick={onToggleAim}
                    className={`pointer-events-auto px-2.5 py-1 rounded-full border cursor-pointer ${
                      hud.isAiming ? 'bg-amber-500/85 border-amber-200 text-slate-950' : 'bg-black/40 border-white/25 text-white'
                    }`}
                  >
                    [{keyTag(kb.aim)}] Aim
                  </button>
                  <button
                    onClick={onReload}
                    className="pointer-events-auto px-2.5 py-1 rounded-full bg-black/40 border border-white/25 text-amber-300 cursor-pointer"
                  >
                    [{keyTag(kb.reload)}] Reload
                  </button>
                </>
              )}
              <button
                onClick={onAttack}
                className="pointer-events-auto w-10 h-10 rounded-full bg-black/45 hover:bg-amber-500/35 border-2 border-white/75 flex items-center justify-center text-white cursor-pointer"
                title="Attack / Use"
              >
                {eqStats?.isRanged ? <Crosshair className="w-5 h-5" /> : <Sword className="w-5 h-5" />}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
