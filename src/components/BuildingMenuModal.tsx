import React, { useMemo, useState } from 'react';
import { ArrowUpCircle, Building2, Check, Hammer, ShieldCheck, X } from 'lucide-react';
import {
  BUILDING_TIER_DURABILITY,
  BUILDING_TIER_NAMES,
  CRAFTING_RECIPES,
  ITEMS,
  UPGRADABLE_BUILDINGS,
} from '../game/items';
import { InventorySlot, UpgradeTargetHud } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface BuildingMenuModalProps {
  inventory: (InventorySlot | null)[];
  nearbyUpgradeTarget: UpgradeTargetHud | null;
  onSelectBuilding: (itemId: string) => void;
  onUpgradeNearby: () => void;
  onClose: () => void;
}

type BuildingFilterTab = 'all' | 'structure' | 'defense' | 'survival' | 'interior';

const TAB_LABELS: { id: BuildingFilterTab; label: string }[] = [
  { id: 'all', label: 'All Pieces' },
  { id: 'structure', label: 'Structures' },
  { id: 'defense', label: 'Defense' },
  { id: 'survival', label: 'Survival' },
  { id: 'interior', label: 'Interior' },
];

export const BuildingMenuModal: React.FC<BuildingMenuModalProps> = ({
  inventory,
  nearbyUpgradeTarget,
  onSelectBuilding,
  onUpgradeNearby,
  onClose,
}) => {
  const [tab, setTab] = useState<BuildingFilterTab>('all');

  const countOf = (itemId: string) =>
    inventory.reduce((acc, s) => (s && s.itemId === itemId ? acc + s.quantity : acc), 0);

  const buildItems = useMemo(() => {
    return Object.values(ITEMS).filter((item) => {
      if (!item.buildingKind) return false;
      if (tab === 'all') return true;
      return item.buildingGroup === tab;
    });
  }, [tab]);

  return (
    <div
      className="fixed inset-0 z-30 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 animate-aaa-fade"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-4xl tactical-panel rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-aaa-modal">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-950/75 border-b border-white/10 gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold tracking-wider text-white uppercase">
                BASE BUILDING &amp; FORTIFICATIONS
              </h2>
              <p className="text-[11px] text-slate-400">
                Select any owned piece or craft blueprints directly into 3D placement mode.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close Building Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nearby Upgrade Banner */}
        {nearbyUpgradeTarget && (
          <div className="px-4 sm:px-5 py-2.5 bg-sky-950/55 border-b border-sky-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <ShieldCheck className="w-5 h-5 text-sky-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-100 flex items-center gap-2 flex-wrap">
                  <span>
                    Nearby: Lv{nearbyUpgradeTarget.currentTier} {nearbyUpgradeTarget.label} (
                    {BUILDING_TIER_NAMES[nearbyUpgradeTarget.currentTier]})
                  </span>
                  <span className="font-mono-hud text-sky-300 tabular-nums">
                    {nearbyUpgradeTarget.hp}/{nearbyUpgradeTarget.maxHp} HP
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">
                  {nearbyUpgradeTarget.nextTier
                    ? `Next Tier: Lv${nearbyUpgradeTarget.nextTier} ${
                        BUILDING_TIER_NAMES[nearbyUpgradeTarget.nextTier]
                      } (${BUILDING_TIER_DURABILITY[nearbyUpgradeTarget.nextTier]} HP) · Cost: ${
                        nearbyUpgradeTarget.costLabel
                      }`
                    : 'Maximum structural fortification reached (Lv4 Reinforced Stone).'}
                </div>
              </div>
            </div>
            {nearbyUpgradeTarget.nextTier && (
              <button
                disabled={!nearbyUpgradeTarget.canAfford}
                onClick={onUpgradeNearby}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 shrink-0 transition ${
                  nearbyUpgradeTarget.canAfford
                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-4 h-4" />
                UPGRADE TO LV{nearbyUpgradeTarget.nextTier}
              </button>
            )}
          </div>
        )}

        {/* Group Filter Tabs */}
        <div className="flex gap-1.5 px-4 sm:px-5 py-2 bg-slate-950/55 border-b border-white/10 overflow-x-auto survival-scroll shrink-0">
          {TAB_LABELS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition cursor-pointer shrink-0 ${
                tab === t.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Building Pieces Grid */}
        <div className="flex-1 min-h-0 p-3 sm:p-5 overflow-y-auto survival-scroll grid grid-cols-1 md:grid-cols-2 gap-3">
          {buildItems.map((item) => {
            const ownedCount = countOf(item.id);
            const recipe = CRAFTING_RECIPES.find((r) => r.outputItemId === item.id);
            const canAffordRecipe = recipe
              ? recipe.ingredients.every((ing) => countOf(ing.itemId) >= ing.quantity)
              : false;
            const isUpgradable = item.buildingKind
              ? UPGRADABLE_BUILDINGS.includes(item.buildingKind)
              : false;
            const actionEnabled = ownedCount > 0 || canAffordRecipe;

            return (
              <div
                key={item.id}
                className="bg-slate-950/75 border border-white/10 rounded-xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-lg bg-slate-900 border border-white/15 flex items-center justify-center shrink-0">
                    <ItemIcon itemId={item.id} className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-white truncate">{item.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {ownedCount > 0 && (
                          <span className="text-[10px] font-mono-hud px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-600/80 text-emerald-300 font-bold tabular-nums">
                            Owned: {ownedCount}
                          </span>
                        )}
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-white/10 text-slate-400 uppercase font-semibold">
                          {item.buildingGroup ?? 'build'}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{item.description}</p>
                    {isUpgradable && (
                      <div className="text-[10px] text-sky-300/90 font-semibold mt-1">
                        Upgradable: Lv1 (120 HP) → Lv2 Wood → Lv3 Stone → Lv4 Reinforced (700 HP)
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap gap-1.5">
                    {recipe?.ingredients.map((ing) => {
                      const have = countOf(ing.itemId);
                      const ok = have >= ing.quantity;
                      return (
                        <span
                          key={ing.itemId}
                          className={`px-2 py-0.5 rounded text-[11px] font-mono-hud font-semibold tabular-nums border ${
                            ok
                              ? 'bg-emerald-950/60 border-emerald-700/70 text-emerald-200'
                              : 'bg-rose-950/60 border-rose-800/70 text-rose-200'
                          }`}
                        >
                          {ITEMS[ing.itemId]?.name.split(' ')[0] ?? ing.itemId} {have}/{ing.quantity}
                        </span>
                      );
                    })}
                  </div>

                  <button
                    disabled={!actionEnabled}
                    onClick={() => {
                      onSelectBuilding(item.id);
                      onClose();
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                      ownedCount > 0
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                        : canAffordRecipe
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {ownedCount > 0 ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        PLACE ({ownedCount})
                      </>
                    ) : canAffordRecipe ? (
                      <>
                        <Hammer className="w-3.5 h-3.5" />
                        CRAFT &amp; PLACE
                      </>
                    ) : (
                      'NEED MATERIALS'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
