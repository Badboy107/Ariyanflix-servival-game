import React, { useMemo, useState } from 'react';
import { Backpack, Package, Scissors, Shield, ShieldCheck, Trash2, X } from 'lucide-react';
import { getUiStrings } from '../game/i18n';
import { ITEMS, WEAPON_STATS } from '../game/items';
import { InventorySlot, ItemDefinition, LanguageCode } from '../game/types';
import { ItemIcon } from './ItemIcon';

type InventoryFilter = 'all' | 'weapons' | 'tools' | 'food' | 'water' | 'medical' | 'resources' | 'ammo' | 'building';

const FILTER_TABS: { id: InventoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'weapons', label: 'Weapons' },
  { id: 'tools', label: 'Tools' },
  { id: 'food', label: 'Food' },
  { id: 'water', label: 'Water' },
  { id: 'medical', label: 'Medical' },
  { id: 'resources', label: 'Resources' },
  { id: 'ammo', label: 'Ammo' },
  { id: 'building', label: 'Build' },
];

const TOOL_IDS = new Set([
  'wooden_axe',
  'stone_axe',
  'iron_axe',
  'stone_pickaxe',
  'iron_pickaxe',
  'hunting_knife',
  'torch',
]);

function matchesFilter(def: ItemDefinition, filter: InventoryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'weapons') return !!def.weaponKind;
  if (filter === 'tools') return TOOL_IDS.has(def.id);
  if (filter === 'food') return !!def.isFood;
  if (filter === 'water') return !!def.isDrink || def.id === 'empty_bottle' || def.id === 'water_container';
  if (filter === 'medical') return def.id === 'bandage' || def.id === 'herbal_salve';
  if (filter === 'resources') return def.category === 'resource' || def.category === 'quest';
  if (filter === 'ammo') return def.category === 'ammo';
  if (filter === 'building') return def.category === 'building';
  return true;
}

interface InventoryModalProps {
  inventory: (InventorySlot | null)[];
  hotbar: (string | null)[];
  activeHotbarIndex: number;
  storageSlots: InventorySlot[] | null;
  activeStorageId: string | null;
  language?: LanguageCode;
  playerName?: string;
  onClose: () => void;
  onSwapSlots: (fromIdx: number, toIdx: number) => void;
  onSplitSlot: (slotIdx: number) => void;
  onUseItem: (slotIdx: number) => void;
  onDropItem: (slotIdx: number, dropAll?: boolean) => void;
  onAssignHotbar: (itemId: string, hotbarIdx: number) => void;
  onUnequipHotbar: (hotbarIdx: number) => void;
  onDepositToStorage: (slotIdx: number) => void;
  onWithdrawFromStorage: (storageIdx: number) => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  inventory,
  hotbar,
  activeHotbarIndex,
  storageSlots,
  activeStorageId,
  language = 'en',
  playerName = 'ARIYAN',
  onClose,
  onSwapSlots,
  onSplitSlot,
  onUseItem,
  onDropItem,
  onAssignHotbar,
  onUnequipHotbar,
  onDepositToStorage,
  onWithdrawFromStorage,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const t = getUiStrings(language);

  const selectedSlot = selectedIdx !== null ? inventory[selectedIdx] : null;
  const selectedDef = selectedSlot ? ITEMS[selectedSlot.itemId] : null;
  const selectedWeaponStats = selectedDef?.weaponKind ? WEAPON_STATS[selectedDef.weaponKind] : null;
  const equippedHotbarIdx = selectedSlot ? hotbar.indexOf(selectedSlot.itemId) : -1;

  const usedSlots = useMemo(() => inventory.filter(Boolean).length, [inventory]);

  const handleSlotClick = (idx: number) => {
    if (dragIdx !== null && dragIdx !== idx) {
      onSwapSlots(dragIdx, idx);
      setDragIdx(null);
      setSelectedIdx(idx);
      return;
    }
    setSelectedIdx(idx);
  };

  return (
    <div
      className="fixed inset-0 z-30 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 animate-aaa-fade"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-5xl tactical-panel rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-aaa-modal">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-950/75 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <Backpack className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold tracking-wider text-white uppercase">
                {activeStorageId ? 'SURVIVOR PACK & STORAGE CRATE' : `${playerName} · ${t.inventory}`}
              </h2>
              <p className="text-[10px] sm:text-xs text-slate-400 font-mono-hud tabular-nums">
                {usedSlots}/{inventory.length} SLOTS · Drag &amp; drop or tap two slots to swap
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close Inventory"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filter Bar */}
        <div className="px-3 sm:px-5 py-2 bg-slate-950/55 border-b border-white/10 flex gap-1.5 overflow-x-auto survival-scroll shrink-0">
          {FILTER_TABS.map((tab) => {
            const count = inventory.reduce((acc, s) => {
              if (!s) return acc;
              const def = ITEMS[s.itemId];
              return def && matchesFilter(def, tab.id) ? acc + 1 : acc;
            }, 0);
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[10px] font-mono-hud tabular-nums ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 min-h-0 p-3 sm:p-5 overflow-y-auto survival-scroll grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left: 30-Slot Pack Grid + Weapon & Equipment Loadout Slots */}
          <div className="lg:col-span-2 flex flex-col gap-3.5">
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 sm:gap-2">
              {inventory.map((slot, idx) => {
                const def = slot ? ITEMS[slot.itemId] : null;
                const isSelected = selectedIdx === idx;
                const isBoundToActive = slot && hotbar[activeHotbarIndex] === slot.itemId;
                const matches = !slot || !def ? filter === 'all' : matchesFilter(def, filter);
                const durPct =
                  slot && slot.durability !== undefined && slot.maxDurability
                    ? Math.max(0, Math.min(100, (slot.durability / slot.maxDurability) * 100))
                    : null;

                return (
                  <button
                    key={idx}
                    draggable={!!slot}
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null) {
                        onSwapSlots(dragIdx, idx);
                        setDragIdx(null);
                        setSelectedIdx(idx);
                      }
                    }}
                    onClick={() => handleSlotClick(idx)}
                    className={`relative aspect-square rounded-lg border flex flex-col items-center justify-center p-1 transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-400 ring-1 ring-amber-400/60'
                        : isBoundToActive
                          ? 'bg-emerald-950/40 border-emerald-500/70 hover:border-emerald-400'
                          : 'bg-slate-950/65 border-white/10 hover:border-white/30'
                    } ${!matches ? 'opacity-25' : ''}`}
                  >
                    {slot && def && (
                      <>
                        {hotbar.includes(slot.itemId) && (
                          <span className="absolute top-0.5 left-1 text-[8px] font-extrabold text-emerald-300">
                            EQ
                          </span>
                        )}
                        <ItemIcon itemId={slot.itemId} className="w-5 h-5 sm:w-6 sm:h-6" />
                        <span className="mt-0.5 text-[9px] sm:text-[10px] text-slate-300 truncate w-full text-center px-0.5">
                          {def.name.split(' ')[0]}
                        </span>
                        <span className="absolute bottom-1 right-1 text-[10px] font-mono-hud font-bold tabular-nums text-amber-300">
                          {slot.quantity > 1 ? slot.quantity : ''}
                        </span>
                        {durPct !== null && (
                          <div className="absolute bottom-0.5 left-1 right-1 h-1 rounded-full bg-slate-900 overflow-hidden">
                            <div
                              className={`h-full ${
                                durPct > 50 ? 'bg-emerald-400' : durPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                              }`}
                              style={{ width: `${durPct}%` }}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Dedicated Weapon Slots (1-3), Quick Equipment Slots (4-6) & Tactical Armor Status */}
            <div className="pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-9 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <span>Weapon Slots (1–3) &amp; Equipment Hotbar (4–6)</span>
                  <span className="text-amber-300 font-mono-hud">ACTIVE #{activeHotbarIndex + 1}</span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {hotbar.map((itemId, hIdx) => {
                    const isActive = activeHotbarIndex === hIdx;
                    const isWeaponSlot = hIdx < 3;
                    return (
                      <div key={hIdx} className="relative">
                        <button
                          onClick={() => {
                            if (selectedSlot && (selectedDef?.weaponKind || selectedDef?.buildingKind)) {
                              onAssignHotbar(selectedSlot.itemId, hIdx);
                            }
                          }}
                          className={`w-full h-12 rounded-lg border flex flex-col items-center justify-center relative cursor-pointer transition ${
                            isActive
                              ? 'border-amber-400 bg-amber-500/20'
                              : isWeaponSlot
                                ? 'bg-slate-950/80 border-amber-500/25 hover:border-amber-400'
                                : 'bg-slate-950/65 border-white/15 hover:border-sky-400'
                          }`}
                          title={itemId ? ITEMS[itemId]?.name : `${isWeaponSlot ? 'Weapon' : 'Quick'} Slot ${hIdx + 1}`}
                        >
                          <span className="absolute top-0.5 left-1 text-[8px] font-mono-hud text-slate-400 font-bold">
                            {isWeaponSlot ? `W${hIdx + 1}` : `Q${hIdx + 1}`}
                          </span>
                          {itemId && <ItemIcon itemId={itemId} className="w-5 h-5" />}
                        </button>
                        {itemId && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnequipHotbar(hIdx);
                            }}
                            className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-700 hover:bg-rose-600 text-white flex items-center justify-center text-[9px] font-bold cursor-pointer"
                            title="Unequip slot"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-3 h-full rounded-lg bg-slate-950/75 border border-white/10 p-2.5 flex items-center gap-2">
                <Shield className="w-5 h-5 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Field Vest</div>
                  <div className="text-xs font-bold text-slate-100 truncate">Tactical Rig</div>
                  <div className="text-[10px] font-mono-hud text-emerald-300">30 Slots Ready</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Item Inspector, Weapon Stats & Storage Crate */}
          <div className="flex flex-col gap-3">
            <div className="bg-slate-950/75 border border-white/10 rounded-xl p-4 flex flex-col gap-3">
              {selectedSlot && selectedDef && selectedIdx !== null ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-lg bg-slate-900/90 border border-white/15 flex items-center justify-center shrink-0">
                      <ItemIcon itemId={selectedSlot.itemId} className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-white truncate">{selectedDef.name}</div>
                      <div className="text-[11px] font-mono-hud uppercase tracking-wider text-amber-400 tabular-nums">
                        {selectedDef.category} · QTY {selectedSlot.quantity}/{selectedDef.maxStack}
                      </div>
                    </div>
                  </div>

                  {selectedWeaponStats && (
                    <div className="grid grid-cols-2 gap-1.5 bg-slate-900/80 border border-white/10 rounded-lg p-2 text-[11px] tabular-nums">
                      <div className="text-slate-400">
                        Damage: <span className="text-rose-300 font-bold">{selectedWeaponStats.damage}</span>
                      </div>
                      <div className="text-slate-400">
                        Range: <span className="text-sky-300 font-bold">{selectedWeaponStats.range}m</span>
                      </div>
                      <div className="text-slate-400">
                        Type:{' '}
                        <span className="text-amber-300 font-bold">
                          {selectedWeaponStats.isRanged ? 'Ranged' : 'Melee'}
                        </span>
                      </div>
                      {selectedWeaponStats.isRanged && selectedWeaponStats.ammoItemId && (
                        <div className="text-slate-400 truncate">
                          Ammo:{' '}
                          <span className="text-emerald-300 font-bold">
                            {ITEMS[selectedWeaponStats.ammoItemId]?.name.split(' ')[0]}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedSlot.durability !== undefined && selectedSlot.maxDurability && (
                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-[11px] text-slate-300 font-mono-hud tabular-nums">
                        <span>Durability</span>
                        <span>
                          {selectedSlot.durability}/{selectedSlot.maxDurability}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden">
                        <div
                          className={`h-full ${
                            selectedSlot.durability / selectedSlot.maxDurability > 0.5
                              ? 'bg-emerald-400'
                              : selectedSlot.durability / selectedSlot.maxDurability > 0.25
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                          }`}
                          style={{
                            width: `${Math.max(
                              0,
                              Math.min(100, (selectedSlot.durability / selectedSlot.maxDurability) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-slate-300 leading-relaxed">{selectedDef.description}</p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {(selectedDef.category === 'consumable' || selectedDef.weaponKind || selectedDef.buildingKind) && (
                      <button
                        onClick={() => {
                          if (equippedHotbarIdx !== -1 && equippedHotbarIdx === activeHotbarIndex && selectedDef.weaponKind) {
                            onUnequipHotbar(equippedHotbarIdx);
                          } else {
                            onUseItem(selectedIdx);
                            if (selectedDef.buildingKind) onClose();
                          }
                        }}
                        className={`flex-1 min-w-[110px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          equippedHotbarIdx !== -1 && equippedHotbarIdx === activeHotbarIndex && selectedDef.weaponKind
                            ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {selectedDef.category === 'consumable'
                          ? t.useItem
                          : selectedDef.buildingKind
                            ? 'PLACE IN WORLD'
                            : equippedHotbarIdx === activeHotbarIndex && equippedHotbarIdx !== -1
                              ? t.unequip
                              : t.equip}
                      </button>
                    )}

                    {selectedDef.stackable && selectedSlot.quantity >= 2 && (
                      <button
                        onClick={() => onSplitSlot(selectedIdx)}
                        className="px-3 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        title="Split stack in half"
                      >
                        <Scissors className="w-3.5 h-3.5" /> {t.split}
                      </button>
                    )}

                    {activeStorageId && (
                      <button
                        onClick={() => onDepositToStorage(selectedIdx)}
                        className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                      >
                        STORE
                      </button>
                    )}

                    <button
                      onClick={() => onDropItem(selectedIdx, false)}
                      className="px-3 py-2 rounded-lg bg-rose-950 hover:bg-rose-900 border border-rose-700 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> {t.drop} 1
                    </button>

                    {selectedSlot.quantity > 1 && (
                      <button
                        onClick={() => onDropItem(selectedIdx, true)}
                        className="px-2.5 py-2 rounded-lg bg-rose-900/70 hover:bg-rose-800 border border-rose-700 text-rose-100 text-xs font-bold cursor-pointer"
                      >
                        {t.drop} ALL
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-400 py-8 text-center">
                  Tap any of the 30 pack slots to inspect weapons, split stacks, equip gear, consume rations, or drop items.
                </div>
              )}
            </div>

            {activeStorageId && storageSlots && (
              <div className="bg-slate-950/80 border border-amber-700/60 rounded-xl p-4 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                  <Package className="w-4 h-4" /> STORAGE CRATE (Tap to Withdraw)
                </div>
                {storageSlots.length === 0 ? (
                  <div className="text-xs text-slate-500 py-3">
                    Crate is empty. Select an item in your pack and click STORE.
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto survival-scroll">
                    {storageSlots.map((st, sIdx) => (
                      <button
                        key={sIdx}
                        onClick={() => onWithdrawFromStorage(sIdx)}
                        className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <ItemIcon itemId={st.itemId} className="w-5 h-5" />
                        <span className="text-[10px] font-mono-hud text-slate-300 tabular-nums">x{st.quantity}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
