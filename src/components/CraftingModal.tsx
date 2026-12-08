import React, { useState } from 'react';
import { Check, Clock, Flame, Hammer, Lock, X } from 'lucide-react';
import { getUiStrings } from '../game/i18n';
import { CRAFTING_RECIPES, ITEMS } from '../game/items';
import { CraftingProgressState, InventorySlot, LanguageCode } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface CraftingModalProps {
  inventory: (InventorySlot | null)[];
  nearWorkbench: boolean;
  nearCampfire?: boolean;
  craftingActive: CraftingProgressState | null;
  language?: LanguageCode;
  onCraft: (recipeId: string) => void;
  onCancelCraft: () => void;
  onClose: () => void;
}

type FilterTab = 'all' | 'tools' | 'weapons' | 'building' | 'food' | 'medical' | 'survival';

export const CraftingModal: React.FC<CraftingModalProps> = ({
  inventory,
  nearWorkbench,
  nearCampfire = false,
  craftingActive,
  language = 'en',
  onCraft,
  onCancelCraft,
  onClose,
}) => {
  const [tab, setTab] = useState<FilterTab>('all');
  const t = getUiStrings(language);

  const countOf = (itemId: string) =>
    inventory.reduce((acc, s) => (s && s.itemId === itemId ? acc + s.quantity : acc), 0);

  const recipes = CRAFTING_RECIPES.filter((r) => {
    if (tab === 'all') return true;
    if (tab === 'building') return r.category === 'building' || r.category === 'interior';
    return r.category === tab;
  });

  const tabs: { id: FilterTab; label: string }[] = [
    { id: 'all', label: t.all },
    { id: 'tools', label: t.tools },
    { id: 'weapons', label: t.weapons },
    { id: 'building', label: t.building },
    { id: 'food', label: t.food },
    { id: 'medical', label: t.medical },
    { id: 'survival', label: t.survival },
  ];

  return (
    <div
      className="fixed inset-0 z-30 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 animate-aaa-fade"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-4xl tactical-panel rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-aaa-modal">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-950/75 border-b border-white/10 gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
            <Hammer className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-bold tracking-wider text-white uppercase">
              {t.crafting}
            </h2>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                nearWorkbench
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              {nearWorkbench ? 'Workbench Active' : 'Field Mode (Workbench unlocks Firearms)'}
            </span>
            {nearCampfire && (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-orange-950/80 border border-orange-500/60 text-orange-300 flex items-center gap-1">
                <Flame className="w-3 h-3" /> Fire Ready
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer shrink-0"
            aria-label="Close Crafting"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Timed Crafting Progress Banner */}
        {craftingActive && (
          <div className="px-4 sm:px-5 py-2.5 bg-amber-950/45 border-b border-amber-500/40 flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-slate-900 border border-amber-500/50 flex items-center justify-center shrink-0">
                <ItemIcon itemId={craftingActive.itemId} className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-200 mb-1">
                  <span className="truncate">Crafting: {craftingActive.itemName}</span>
                  <span className="font-mono-hud tabular-nums text-amber-300 shrink-0">
                    {craftingActive.remainingSec.toFixed(1)}s left
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-900 border border-white/10 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-100"
                    style={{ width: `${Math.round(craftingActive.progress * 100)}%` }}
                  />
                </div>
              </div>
            </div>
            <button
              onClick={onCancelCraft}
              className="px-3 py-1.5 rounded-lg bg-rose-900/80 hover:bg-rose-800 border border-rose-500/60 text-rose-100 text-xs font-bold cursor-pointer shrink-0"
            >
              CANCEL (REFUND)
            </button>
          </div>
        )}

        {/* 7 Required Category Tabs: All, Tools, Weapons, Building, Food, Medical, Survival */}
        <div className="flex gap-1.5 px-4 sm:px-5 py-2 bg-slate-950/55 border-b border-white/10 overflow-x-auto survival-scroll shrink-0">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition cursor-pointer shrink-0 ${
                tab === item.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Recipes Grid */}
        <div className="flex-1 min-h-0 p-3 sm:p-5 overflow-y-auto survival-scroll grid grid-cols-1 md:grid-cols-2 gap-3">
          {recipes.map((recipe) => {
            const outDef = ITEMS[recipe.outputItemId];
            if (!outDef) return null;
            const benchOk = !recipe.requiresWorkbench || nearWorkbench;
            const fireOk = !recipe.requiresCampfire || nearCampfire;
            const hasMaterials = recipe.ingredients.every((ing) => countOf(ing.itemId) >= ing.quantity);
            const isThisCrafting = craftingActive?.recipeId === recipe.id;
            const busyOther = craftingActive !== null && !isThisCrafting;
            const canCraft = benchOk && fireOk && hasMaterials && craftingActive === null;

            return (
              <div
                key={recipe.id}
                className={`bg-slate-950/75 border rounded-xl p-3.5 flex flex-col justify-between gap-3 ${
                  isThisCrafting ? 'border-amber-400' : 'border-white/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-lg bg-slate-900 border border-white/15 flex items-center justify-center shrink-0">
                    <ItemIcon itemId={recipe.outputItemId} className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-white truncate">
                        {outDef.name} {recipe.outputQuantity > 1 ? `x${recipe.outputQuantity}` : ''}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[10px] font-mono-hud px-1.5 py-0.5 rounded bg-slate-900 border border-white/10 text-slate-300 flex items-center gap-1 tabular-nums">
                          <Clock className="w-2.5 h-2.5 text-amber-400" />
                          {recipe.craftTime.toFixed(1)}s
                        </span>
                        {recipe.requiresWorkbench && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950/90 text-sky-300 border border-sky-700/70">
                            Bench
                          </span>
                        )}
                        {recipe.requiresCampfire && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-950/90 text-orange-300 border border-orange-600/70">
                            Fire
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{outDef.description}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap gap-1.5">
                    {recipe.ingredients.map((ing) => {
                      const owned = countOf(ing.itemId);
                      const ok = owned >= ing.quantity;
                      return (
                        <span
                          key={ing.itemId}
                          className={`px-2 py-0.5 rounded text-[11px] font-mono-hud font-semibold tabular-nums border ${
                            ok
                              ? 'bg-emerald-950/60 border-emerald-700/70 text-emerald-200'
                              : 'bg-rose-950/60 border-rose-800/70 text-rose-200'
                          }`}
                        >
                          {ITEMS[ing.itemId]?.name.split(' ')[0] ?? ing.itemId} {owned}/{ing.quantity}
                        </span>
                      );
                    })}
                  </div>

                  <button
                    disabled={!canCraft}
                    onClick={() => onCraft(recipe.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                      canCraft
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                        : isThisCrafting
                          ? 'bg-amber-500/20 border border-amber-400 text-amber-300 cursor-wait'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {!benchOk || !fireOk ? <Lock className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                    {!benchOk
                      ? 'NEED BENCH'
                      : !fireOk
                        ? 'NEED FIRE'
                        : isThisCrafting
                          ? 'CRAFTING...'
                          : busyOther
                            ? 'BUSY'
                            : t.craft}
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
